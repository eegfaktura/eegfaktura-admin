import React from "react";
import {render, screen} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RegistrationAccountsPage from "./RegistrationAccounts.page";
import {Api, EegService} from "../../services/eeg.service";
import {AccountView} from "../../model/eeg.model";

const account = (username: string, props: Partial<AccountView> = {}): AccountView => ({
  username, firstname: "Anna", lastname: username, email: `${username}@test.local`, enabled: true, passwordPending: true, ...props,
})

const openPage = async (resendPasswordMail: EegService["resendPasswordMail"]) => {
  Api.eegService = {
    getEeg: async () => [{tenant: "TE100002", name: "Test"}],
    getAccounts: async () => [account("offen"), account("aktiv", {passwordPending: false}), account("gesperrt", {enabled: false})],
    resendPasswordMail,
  } as unknown as EegService
  render(<RegistrationAccountsPage/>)
  await userEvent.click(screen.getByLabelText("EEG"))
  await userEvent.click(await screen.findByText("TE100002 – Test"))
  return await screen.findAllByRole("button", {name: /Mail erneut senden/})
}

describe("send the set-password mail again (platform#325)", () => {
  it("offers it only for an enabled account without a password, and reports success", async () => {
    const send = vi.fn(async () => undefined)
    const buttons = await openPage(send)
    expect(buttons).toHaveLength(1)

    await userEvent.click(buttons[0])
    expect(send).toHaveBeenCalledWith("TE100002", "offen")
    expect(await screen.findByText(/Mail an offen@test.local gesendet/)).toBeInTheDocument()
  })

  it("shows why the mail was not sent", async () => {
    const [button] = await openPage(async () => "Das Passwort ist schon gesetzt.")
    await userEvent.click(button)
    expect(await screen.findByText(/nicht gesendet: Das Passwort ist schon gesetzt/)).toBeInTheDocument()
  })

  it("shows a connection error", async () => {
    const [button] = await openPage(async () => { throw new Error("Failed to fetch") })
    await userEvent.click(button)
    expect(await screen.findByText(/nicht gesendet: Failed to fetch/)).toBeInTheDocument()
    expect(button).toBeEnabled()
  })
})

describe("resendPasswordMail of the service", () => {
  const service = new EegService({getToken: async () => "token"} as any)
  afterEach(() => vi.unstubAllGlobals())

  it("sends the username in the body and answers with the reason of a refusal", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({status: 409, message: "deaktiviert"}), {status: 409}))
    vi.stubGlobal("fetch", fetchMock)
    expect(await service.resendPasswordMail("TE100002", "offen")).toBe("deaktiviert")
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toMatch(/\/eeg\/passwordMail\?tenant=TE100002$/)
    expect(init.body).toBe('{"username":"offen"}')
  })

  it("answers undefined when it was sent, and the status without a body", async () => {
    vi.stubGlobal("fetch", async () => new Response('{"status":200,"message":""}'))
    expect(await service.resendPasswordMail("TE100002", "offen")).toBeUndefined()
    vi.stubGlobal("fetch", async () => new Response("", {status: 404, statusText: "Not Found"}))
    expect(await service.resendPasswordMail("TE100002", "offen")).toBe("Not Found")
  })
})
