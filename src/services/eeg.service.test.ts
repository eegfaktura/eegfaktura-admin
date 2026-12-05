import {APIError, EegService} from "./eeg.service";
import {AuthService} from "./auth.service";
import {EegRegister, PontonRegister} from "../model/eeg.model";
import {answer} from "../testUtils";

// admin-backend answers POST /eeg/ponton with {status, message} in the body: up to admin-backend#59 always with
// HTTP 200, since then with HTTP 400 (MAIL/NONE) or 502 (failure). Both must read the same (any deploy order).

const ponton = {
  tenant: "RC100100", rcNumber: "RC100100",
  pontonInfo: {username: "", password: "", domain: "edanet.at", pontonCommType: "KEP"},
} as PontonRegister

const authService = {getToken: async () => "token"} as unknown as AuthService

describe("EegService.registerPonton", () => {
  const service = new EegService(authService)

  it("resolves when the body status is 200", async () => {
    answer(200, {status: 200, message: "registered"})
    await expect(service.registerPonton(ponton)).resolves.toEqual({status: 200, message: "registered"})
  })

  it.each([500, 501, 502])("rejects with the body message when the body status is %i", async (status) => {
    answer(200, {status, message: "Ponton nicht erreichbar"})
    const err = await service.registerPonton(ponton).catch(e => e)
    expect(err).toBeInstanceOf(APIError)
    expect(err.code).toBe(status)
    expect(err.message).toContain("Ponton nicht erreichbar")
    expect(err.message).toContain("bereits erfolgt")
  })

  it("resolves when the body has no numeric status", async () => {
    answer(200, {message: "ok"})
    await expect(service.registerPonton(ponton)).resolves.toEqual({message: "ok"})
  })

  it("rejects with a clear message when the body is not JSON", async () => {
    answer(200, undefined)
    const err = await service.registerPonton(ponton).catch(e => e)
    expect(err).toBeInstanceOf(APIError)
    expect(err.message).toBe("Ponton-Registrierung: ungültige Antwort vom Server")
  })

  it("rejects when the HTTP status is not ok", async () => {
    answer(500, {code: 500, message: "boom"})
    await expect(service.registerPonton(ponton)).rejects.toBeInstanceOf(APIError)
  })

  it.each([
    ["old: 200", 200, 400],
    ["new: 400", 400, 400],
    ["old: 200", 200, 500],
    ["new: 502", 502, 502],
  ])("%s (HTTP %i, body status %i): the same message", async (_, httpStatus, status) => {
    answer(httpStatus, {status, message: "Ponton-Kommunikation ist MAIL"})
    const err = await service.registerPonton(ponton).catch(e => e)
    expect(err).toBeInstanceOf(APIError)
    expect(err.code).toBe(status)
    expect(err.message).toBe('Ponton-Kommunikation ist MAIL (Registrierung bei Ponton evtl. bereits erfolgt; ein erneuter Versuch kann "bereits registriert" melden.)')
  })

  it("400 without a Ponton outcome in the body keeps the general error", async () => {
    answer(400, {code: 400, message: "Anfrage ungültig"})
    const err = await service.registerPonton(ponton).catch(e => e)
    expect(err).toBeInstanceOf(APIError)
    expect(err.code).toBe(400)
    expect(err.message).toBe("Anfrage ungültig")
  })

  it("502 of a gateway without a body keeps the general error", async () => {
    answer(502, undefined, "Bad Gateway")
    const err = await service.registerPonton(ponton).catch(e => e)
    expect(err).toBeInstanceOf(APIError)
    expect(err.code).toBe(500)
    expect(err.message).toBe("Bad Gateway")
  })

  it("403 of the auth middleware keeps the general error", async () => {
    answer(403, {error: "superuser role required"})
    const err = await service.registerPonton(ponton).catch(e => e)
    expect(err).toBeInstanceOf(APIError)
    expect(err.status).toBe(403)
    expect(err.message).not.toContain("Ponton")
  })
})

describe("EegService.registerEeg", () => {
  const registered = {code: 201, message: "EEG registriert", accounts: [{email: "a@b.at", status: "failed", message: "Keycloak nicht erreichbar"}]}

  it.each([200, 201])("resolves with the body for HTTP %i (old and new admin-backend, #59)", async (httpStatus) => {
    answer(httpStatus, registered)
    await expect(new EegService(authService).registerEeg({} as EegRegister)).resolves.toEqual(registered)
  })

  it("an empty body of a success is a registration without the summary of the logins", async () => {
    answer(201, undefined)
    await expect(new EegService(authService).registerEeg({} as EegRegister)).resolves.toBeUndefined()
  })

  it.each([
    [400, 501, "Creating Tenant failed!"],
    [400, 502, "Creating Tenant failed! timeout"],
    [400, 510, "Creating Keycloak User failed!"],
    [502, 502, "Creating Tenant failed! timeout"],
  ])("rejects HTTP %i with body code %i and its message", async (httpStatus, code, message) => {
    answer(httpStatus, {code, message})
    const err = await new EegService(authService).registerEeg({} as EegRegister).catch(e => e)
    expect(err).toBeInstanceOf(APIError)
    expect(err.status).toBe(httpStatus)
    expect(err.code).toBe(code)
    expect(err.message).toBe(message)
  })

  it("rejects with the admin-backend's code and message for an EEG that exists (261015-ca1)", async () => {
    const message = "EEG ist bereits registriert (Tenant RC100100, RC-Nummer RC100100). Es wurde nichts geändert; fehlende Logins oder Ponton über „EEG Accounts“ bzw. „Ponton Verbindung“ ergänzen."
    answer(409, {code: 409, message})
    const err = await new EegService(authService).registerEeg({} as EegRegister).catch(e => e)
    expect(err).toBeInstanceOf(APIError)
    expect(err.code).toBe(409)
    expect(err.message).toBe(message)
  })
})

describe("addAccount (platform#166)", () => {
  const service = new EegService({getToken: async () => "t"} as any)

  it("returns the result of the admin-backend, also for 400", async () => {
    answer(400, {email: "x", status: "failed", message: "E-Mail-Adresse ungültig"})
    await expect(service.addAccount("RC1", {firstname: "A", lastname: "B", email: "x"}))
      .resolves.toEqual({email: "x", status: "failed", message: "E-Mail-Adresse ungültig"})
  })

  it("treats an answer without a result (403) as failed", async () => {
    answer(403, {error: "superuser role required"})
    const r = await service.addAccount("RC1", {firstname: "A", lastname: "B", email: "a@test.local"})
    expect(r.status).toBe("failed")
    expect(r.email).toBe("a@test.local")
  })
})

// a success status other than 200 has no body (admin 261205-mm5): an empty list, not undefined
describe("EegService lists", () => {
  const service = new EegService(authService)

  it("returns the list of a 200 answer", async () => {
    answer(200, [{id: "AT003000", name: "Netz"}])
    await expect(service.getOperators()).resolves.toEqual([{id: "AT003000", name: "Netz"}])
  })

  it("returns an empty list for an answer without a body", async () => {
    answer(204, undefined)
    await expect(service.getOperators()).resolves.toEqual([])
    await expect(service.getEeg()).resolves.toEqual([])
    await expect(service.getParticipants("RC100100")).resolves.toEqual([])
  })
})
