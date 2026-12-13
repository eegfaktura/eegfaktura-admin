import {PortalService} from "./portal.service";
import {AuthService} from "./auth.service";
import {AdminUpdateData} from "../model/admin.model";
import {answer} from "../testUtils";
import {APIError} from "./api-error";

// admin-backend answers a master-data update with the updated record, or with 400 when
// the backend refused it (admin-backend 261005-ca13).

const authService = {getToken: async () => "token"} as unknown as AuthService

const update = {tenant: "TE100002", participantId: "p1", meteringPoint: "AT001", value: {}} as AdminUpdateData

describe("PortalService master-data updates", () => {
  const service = new PortalService(authService)
  const calls: [string, (s: PortalService) => Promise<unknown>][] = [
    ["changeProcessState", s => s.changeProcessState("PROCESSSTATUS", {...update})],
    ["changeParticipantState", s => s.changeParticipantState("PARTICIPANT", {...update})],
  ]

  it.each(calls)("%s resolves with the body for any 2xx, not only 200", async (_, call) => {
    answer(201, {tenant: "TE100002"})
    await expect(call(service)).resolves.toEqual({tenant: "TE100002"})
  })

  it.each(calls)("%s rejects with the status when the update is refused", async (_, call) => {
    answer(400, undefined)
    await expect(call(service)).rejects.toThrow("400")
  })

  // since admin-backend#59 the backend's own status (4xx/5xx) or 500 instead of always 400
  it.each([404, 409, 500, 502])("rejects with the status %i", async (status) => {
    answer(status, {error: "x"})
    await expect(service.changeProcessState("PROCESSSTATUS", {...update})).rejects.toThrow(String(status))
  })

  it("carries the backend's message as detail and keeps the status in the text", async () => {
    answer(400, {message: "Überschneidung mit einer anderen Lücke"}, "Bad Request")
    const e = await service.changeProcessState("SUPPLYGAP", {...update}).catch(x => x)
    expect(e).toBeInstanceOf(APIError)
    expect(e.status).toBe(400)
    expect(e.message).toBe("400 Bad Request")
    expect(e.detail).toBe("Überschneidung mit einer anderen Lücke")
  })

  it("cuts the message to 200 characters", async () => {
    answer(400, {message: "x".repeat(300)})
    const e = await service.changeProcessState("SUPPLYGAP", {...update}).catch(x => x)
    expect(e.detail).toHaveLength(200)
  })

  it.each([[{error: "x"}], [{message: ""}], [{message: 5}], [undefined]])("has no detail for the body %j", async (body) => {
    answer(400, body)
    const e = await service.changeProcessState("SUPPLYGAP", {...update}).catch(x => x)
    expect(e.status).toBe(400)
    expect(e.detail).toBeUndefined()
  })

  it("tolerates a body that is not JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: false, status: 501, statusText: "", json: async () => { throw new SyntaxError("Unexpected token") },
    }))
    const e = await service.changeProcessState("SUPPLYGAP", {...update}).catch(x => x)
    expect(e.message).toBe("501")
    expect(e.detail).toBeUndefined()
  })

  it("keeps the status text in the error when there is one", async () => {
    answer(400, undefined, "Bad Request")
    await expect(service.changeParticipantState("PARTICIPANT", {...update})).rejects.toThrow("400 Bad Request")
  })
})
