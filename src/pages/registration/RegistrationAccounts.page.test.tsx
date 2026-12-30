import React from "react";
import {render, screen, waitFor} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RegistrationAccountsPage from "./RegistrationAccounts.page";
import {Api, APIError, EegService} from "../../services/eeg.service";
import {AccountView} from "../../model/eeg.model";

const account = (username: string, props: Partial<AccountView> = {}): AccountView => ({
  username, firstname: "Anna", lastname: username, email: `${username}@test.local`, enabled: true, passwordPending: true, ...props,
})

const openPage = async (resendPasswordMail: EegService["resendPasswordMail"]) => {
  Api.eegService = {
    getEeg: async () => [{tenant: "TE100002", name: "Test"}],
    getAccounts: async () => [account("offen"), account("aktiv", {passwordPending: false}), account("gesperrt", {enabled: false}),
      account("ohne", {email: ""})],
    resendPasswordMail,
  } as unknown as EegService
  render(<RegistrationAccountsPage/>)
  await userEvent.click(screen.getByLabelText("EEG"))
  await userEvent.click(await screen.findByText("TE100002 – Test"))
  return await screen.findAllByRole("button", {name: /Mail erneut senden/})
}

describe("send the set-password mail again (platform#325)", () => {
  it("offers it only for an enabled account with an e-mail and without a password, and reports success", async () => {
    const send = vi.fn(async () => undefined)
    const buttons = await openPage(send)
    expect(buttons).toHaveLength(1)

    await userEvent.click(buttons[0])
    expect(send).toHaveBeenCalledWith("TE100002", "offen")
    expect(await screen.findByText(/Mail an offen@test.local gesendet/)).toBeInTheDocument()
  })

  it("shows why the mail was not sent, and loads the list again", async () => {
    const [button] = await openPage(async () => { throw new APIError(409, 409, "Das Passwort ist schon gesetzt.") })
    Api.eegService.getAccounts = async () => [account("offen", {passwordPending: false})]
    await userEvent.click(button)
    expect(await screen.findByText(/nicht gesendet: Das Passwort ist schon gesetzt/)).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole("button", {name: /Mail erneut senden/})).not.toBeInTheDocument())
  })

  it.each([
    ["a lost connection", new Error("Failed to fetch")],
    ["a timeout", new APIError(500, 500, "Internal Server Error")],
  ])("does not claim that nothing was sent after %s", async (_, error) => {
    const [button] = await openPage(async () => { throw error })
    await userEvent.click(button)
    expect(await screen.findByText(/evtl. trotzdem gesendet/)).toBeInTheDocument()
    expect(button).toBeEnabled()
  })
})

describe("resendPasswordMail of the service", () => {
  const service = new EegService({getToken: async () => "token"} as any)
  afterEach(() => vi.unstubAllGlobals())

  it("sends the username in the body", async () => {
    const fetchMock = vi.fn(async () => new Response('{"code":200,"message":""}'))
    vi.stubGlobal("fetch", fetchMock)
    await service.resendPasswordMail("TE100002", "offen")
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toMatch(/\/eeg\/passwordMail\?tenant=TE100002$/)
    expect(init.body).toBe('{"username":"offen"}')
  })

  it("fails with the code and text of a refusal", async () => {
    vi.stubGlobal("fetch", async () => new Response('{"code":409,"message":"deaktiviert"}', {status: 409}))
    await expect(service.resendPasswordMail("TE100002", "offen")).rejects.toMatchObject({code: 409, message: "deaktiviert"})
  })
})
