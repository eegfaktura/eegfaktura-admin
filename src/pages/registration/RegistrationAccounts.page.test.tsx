import React from "react";
import {render, screen, waitFor, within} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import RegistrationAccountsPage from "./RegistrationAccounts.page";
import {Api, APIError, EegService} from "../../services/eeg.service";
import {AccountView} from "../../model/eeg.model";

const account = (username: string, props: Partial<AccountView> = {}): AccountView => ({
  username, firstname: "Anna", lastname: username, email: `${username}@test.local`, enabled: true, passwordPending: false,
  tenants: ["TE100002"], protected: false, ...props,
})

const service = (accounts: AccountView[], calls: Partial<EegService> = {}) => {
  const api = {
    getEeg: vi.fn(async () => [{tenant: "TE100002", name: "Test"}]),
    getAccounts: vi.fn(async () => accounts),
    searchAccounts: vi.fn(async () => ({accounts, more: false})),
    resendPasswordMail: vi.fn(async () => undefined),
    removeAccount: vi.fn(async () => undefined),
    lockAccount: vi.fn(async () => undefined),
    updateAccount: vi.fn(async () => undefined),
  }
  Api.eegService = {...api, ...calls} as unknown as EegService
  return api
}

const openEeg = async () => {
  render(<RegistrationAccountsPage/>)
  await userEvent.click(screen.getByLabelText("EEG"))
  await userEvent.click(await screen.findByText("TE100002 – Test"))
  await screen.findByRole("table")
}

const typeSearch = async (text: string) => {
  render(<RegistrationAccountsPage/>)
  await userEvent.click(screen.getByRole("tab", {name: "Account suchen"}))
  await userEvent.type(screen.getByLabelText("Name, E-Mail oder Benutzername"), text)
}

const search = async (text: string) => {
  await typeSearch(text)
  await click("Suchen")
}

const click = async (name: string | RegExp) => userEvent.click(await screen.findByRole("button", {name}))
const confirm = async (name: string) => {
  const button = within(await screen.findByRole("dialog")).getByRole("button", {name})
  await waitFor(() => expect(button).toBeEnabled())
  await userEvent.click(button)
}
const dialogGone = () => waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())

describe("send the set-password mail again (platform#325)", () => {
  const pending = {passwordPending: true}

  it("offers it only for an unlocked account with an e-mail and without a password, and reports success", async () => {
    const api = service([account("offen", pending), account("aktiv"), account("gesperrt", {...pending, enabled: false}),
      account("ohne", {...pending, email: ""})])
    await openEeg()
    expect(screen.getAllByRole("button", {name: /Mail erneut senden/})).toHaveLength(1)

    await click(/Mail erneut senden/)
    expect(api.resendPasswordMail).toHaveBeenCalledWith("TE100002", "offen")
    expect(await screen.findByText(/Mail an offen@test.local gesendet/)).toBeInTheDocument()
  })

  it("shows why the mail was not sent, and loads the list again", async () => {
    const api = service([account("offen", pending)], {
      resendPasswordMail: async () => { throw new APIError(409, 409, "Das Passwort ist schon gesetzt.") },
    })
    await openEeg()
    api.getAccounts.mockResolvedValue([account("offen")])
    await click(/Mail erneut senden/)
    expect(await screen.findByText(/nicht gesendet: Das Passwort ist schon gesetzt/)).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole("button", {name: /Mail erneut senden/})).not.toBeInTheDocument())
  })

  it.each([
    ["a lost connection", new Error("Failed to fetch")],
    ["a timeout", new APIError(500, 500, "Internal Server Error")],
  ])("does not claim that nothing was sent after %s", async (_, error) => {
    service([account("offen", pending)], {resendPasswordMail: async () => { throw error }})
    await openEeg()
    await click(/Mail erneut senden/)
    expect(await screen.findByText(/evtl. trotzdem gesendet/)).toBeInTheDocument()
  })
})

describe("remove the access to a community (platform#326)", () => {
  it("names what stays, removes it and loads the list again", async () => {
    const api = service([account("bernd", {tenants: ["TE100002", "TE100003"]}), account("clara")])
    await openEeg()
    await click("Zugang zu TE100002 entfernen für bernd")
    const dialog = await screen.findByRole("dialog")
    expect(dialog).toHaveTextContent("einer weiteren EEG bleibt: TE100003")
    await waitFor(() => expect(dialog).not.toHaveTextContent("werden geprüft"))
    expect(dialog).not.toHaveTextContent("niemand mehr")
    api.getAccounts.mockResolvedValue([account("clara")])
    await confirm("Zugang entfernen")
    expect(api.removeAccount).toHaveBeenCalledWith("TE100002", "bernd")
    await dialogGone()
    expect(screen.getByText("Anna bernd hat keinen Zugang zu TE100002 mehr.")).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole("cell", {name: "bernd"})).not.toBeInTheDocument())
  })

  it.each([
    ["locked", {enabled: false}], ["without a password", {passwordPending: true}], ["a support account", {protected: true}],
  ])("warns when the only other account is %s", async (_, other) => {
    service([account("bernd"), account("clara", other)])
    await openEeg()
    await click("Zugang zu TE100002 entfernen für bernd")
    expect(await screen.findByText("Danach hat niemand mehr Zugang zu dieser EEG.")).toBeInTheDocument()
  })

  it("stays open with the reason when it is refused", async () => {
    service([account("bernd")], {removeAccount: async () => { throw new APIError(409, 409, "Support-Account") }})
    await openEeg()
    await click("Zugang zu TE100002 entfernen für bernd")
    await confirm("Zugang entfernen")
    expect(await within(screen.getByRole("dialog")).findByText("Nicht geändert: Support-Account")).toBeInTheDocument()
  })
})

describe("lock and change an account (platform#326)", () => {
  it("locks after naming all communities", async () => {
    const api = service([account("bernd", {tenants: ["TE100002", "TE100003"]})])
    await openEeg()
    await click("bernd sperren")
    expect(await screen.findByText(/alle 2 EEGs des Accounts: TE100002, TE100003/)).toBeInTheDocument()
    await confirm("Sperren")
    expect(api.lockAccount).toHaveBeenCalledWith("bernd", true)
    await dialogGone()
  })

  it("unlocks a locked account", async () => {
    const api = service([account("bernd", {enabled: false})])
    await openEeg()
    expect(screen.getByRole("cell", {name: "gesperrt"})).toBeInTheDocument()
    await click("bernd entsperren")
    await confirm("Entsperren")
    expect(api.lockAccount).toHaveBeenCalledWith("bernd", false)
  })

  it("saves trimmed values and points to a new mail when the old link is void", async () => {
    const api = service([account("bernd", {passwordPending: true})])
    await openEeg()
    await click("bernd ändern")
    const email = within(await screen.findByRole("dialog")).getByLabelText("E-Mail")
    await userEvent.clear(email)
    await userEvent.type(email, "neu@test.local")
    await userEvent.type(within(screen.getByRole("dialog")).getByLabelText("Vorname"), " ")
    await confirm("Speichern")
    await waitFor(() => expect(api.updateAccount).toHaveBeenCalledWith("bernd", {firstname: "Anna", lastname: "bernd", email: "neu@test.local"}))
    expect(await screen.findByText(/bisherige Link .* gilt nicht mehr/)).toBeInTheDocument()
  })

  it("sends no e-mail that was not changed: the one shown may be out of date", async () => {
    const api = service([account("bernd")])
    await openEeg()
    await click("bernd ändern")
    await userEvent.type(within(await screen.findByRole("dialog")).getByLabelText("Nachname"), "s")
    await confirm("Speichern")
    await waitFor(() => expect(api.updateAccount).toHaveBeenCalledWith("bernd", {firstname: "Anna", lastname: "bernds"}))
  })

  it("sends the old address again after an unconfirmed attempt with another one", async () => {
    const api = service([account("bernd")])
    await openEeg()
    await click("bernd ändern")
    const email = within(await screen.findByRole("dialog")).getByLabelText("E-Mail")
    const save = async (address: string) => {
      await userEvent.clear(email)
      await userEvent.type(email, address)
      await confirm("Speichern")
    }
    api.updateAccount.mockRejectedValueOnce(new APIError(502, 502, "nicht bestätigt"))
    await save("neu@test.local")
    await screen.findByText("nicht bestätigt")
    await save("bernd@test.local")
    await waitFor(() => expect(api.updateAccount).toHaveBeenLastCalledWith("bernd",
      {firstname: "Anna", lastname: "bernd", email: "bernd@test.local"}))
  })

  it("does not send invalid input", async () => {
    const api = service([account("bernd")])
    await openEeg()
    await click("bernd ändern")
    await userEvent.clear(within(await screen.findByRole("dialog")).getByLabelText("Nachname"))
    await confirm("Speichern")
    expect(await screen.findByText("Nachname fehlt")).toBeInTheDocument()
    expect(api.updateAccount).not.toHaveBeenCalled()
  })

  it("offers no change for a protected account", async () => {
    service([account("super", {protected: true})])
    await openEeg()
    expect(screen.getByText("nur in Keycloak änderbar")).toBeInTheDocument()
    expect(screen.queryByRole("button", {name: /ändern|sperren|entfernen/})).not.toBeInTheDocument()
  })
})

describe("search over all communities (platform#326)", () => {
  it("shows every community of an account and removes the chosen one", async () => {
    const api = service([account("bernd", {tenants: ["TE100002", "TE100003"]}), account("leer", {tenants: []})])
    await search("bernd")
    expect(api.searchAccounts).toHaveBeenCalledWith("bernd")
    await click("Zugang zu TE100003 entfernen für bernd")
    await confirm("Zugang entfernen")
    expect(api.removeAccount).toHaveBeenCalledWith("TE100003", "bernd")
    await waitFor(() => expect(api.searchAccounts).toHaveBeenCalledTimes(2))
  })

  it("keeps the outcome when loading the result again fails", async () => {
    const api = service([account("bernd")])
    await search("bernd")
    await click("bernd sperren")
    api.searchAccounts.mockRejectedValue(new APIError(502, 502, "Die Suche ist fehlgeschlagen."))
    await confirm("Sperren")
    expect(await screen.findByText(/Die Suche ist fehlgeschlagen/)).toBeInTheDocument()
    expect(screen.getByText("Account von Anna bernd gesperrt.")).toBeInTheDocument()
  })

  it("keeps a failed change open when loading the result again fails too", async () => {
    const api = service([account("bernd")], {lockAccount: async () => { throw new APIError(502, 502, "nicht bestätigt") }})
    await search("bernd")
    await click("bernd sperren")
    api.searchAccounts.mockRejectedValue(new APIError(502, 502, "Die Suche ist fehlgeschlagen."))
    await confirm("Sperren")
    expect(await screen.findByText(/Die Suche ist fehlgeschlagen/)).toBeInTheDocument()
    expect(within(screen.getByRole("dialog", {hidden: true})).getByText("nicht bestätigt")).toBeInTheDocument()
  })

  it("finds an account by its username after a change", async () => {
    const api = service([account("bernd", {passwordPending: true})])
    await search("falsch@test")
    await click("bernd ändern")
    const email = within(await screen.findByRole("dialog")).getByLabelText("E-Mail")
    await userEvent.clear(email)
    await userEvent.type(email, "neu@test.local")
    await confirm("Speichern")
    await waitFor(() => expect(api.searchAccounts).toHaveBeenLastCalledWith("bernd"))
    expect(await screen.findByText(/bitte „Mail erneut senden“ verwenden/)).toBeInTheDocument()
    expect(await screen.findByRole("button", {name: /Mail erneut senden/})).toBeInTheDocument()
  })

  it("does not replace a newer search when an older mail is refused", async () => {
    let refuse = (_: Error) => {}
    const api = service([account("anna", {passwordPending: true})], {
      resendPasswordMail: () => new Promise<void>((_, reject) => { refuse = reject }),
    })
    await search("anna")
    await click(/Mail erneut senden/)
    const field = screen.getByLabelText("Name, E-Mail oder Benutzername")
    await userEvent.clear(field)
    await userEvent.type(field, "bernd")
    await click("Suchen")
    await waitFor(() => expect(api.searchAccounts).toHaveBeenLastCalledWith("bernd"))
    refuse(new APIError(409, 409, "Das Passwort ist schon gesetzt."))
    await new Promise(r => setTimeout(r))
    expect(api.searchAccounts).toHaveBeenLastCalledWith("bernd")
    expect(api.searchAccounts).toHaveBeenCalledTimes(2)
  })

  it("loads the current search when an older mail is refused after a change", async () => {
    let refuse = (_: Error) => {}
    const api = service([account("anna", {passwordPending: true}), account("bernd")], {
      resendPasswordMail: () => new Promise<void>((_, reject) => { refuse = reject }),
    })
    await search("test")
    await click(/Mail erneut senden/)
    await click("bernd ändern")
    await userEvent.type(within(await screen.findByRole("dialog")).getByLabelText("Nachname"), "s")
    await confirm("Speichern")
    await waitFor(() => expect(api.searchAccounts).toHaveBeenCalledTimes(2))
    refuse(new APIError(409, 409, "Das Passwort ist schon gesetzt."))
    await waitFor(() => expect(api.searchAccounts).toHaveBeenCalledTimes(3))
    expect(api.searchAccounts).toHaveBeenLastCalledWith("bernd")
  })

  it("needs 3 characters", async () => {
    const api = service([])
    await typeSearch("be ")
    expect(screen.getByRole("button", {name: "Suchen"})).toBeDisabled()
    expect(api.searchAccounts).not.toHaveBeenCalled()
  })

  it("says when there are more accounts, or why the search failed", async () => {
    const api = service([])
    api.searchAccounts.mockResolvedValueOnce({accounts: [account("bernd")], more: true})
    await search("bernd")
    expect(await screen.findByText(/mehr als 1 Treffer/)).toBeInTheDocument()
    api.searchAccounts.mockRejectedValueOnce(new APIError(502, 502, "Die Suche ist fehlgeschlagen."))
    await click("Suchen")
    expect(await screen.findByText(/Die Suche ist fehlgeschlagen/)).toBeInTheDocument()
    expect(screen.queryByText("Keine Accounts gefunden.")).not.toBeInTheDocument()
  })
})

describe("the account calls of the service", () => {
  const api = new EegService({getToken: async () => "token"} as any)
  afterEach(() => vi.unstubAllGlobals())

  it.each([
    ["resendPasswordMail", () => api.resendPasswordMail("TE100002", "ott"), "/eeg/passwordMail?tenant=TE100002", {username: "ott"}],
    ["removeAccount", () => api.removeAccount("TE100002", "ott"), "/eeg/account/remove?tenant=TE100002", {username: "ott"}],
    ["lockAccount", () => api.lockAccount("ott", true), "/eeg/account/lock", {username: "ott", locked: true}],
    ["updateAccount", () => api.updateAccount("ott", {firstname: "A", lastname: "O", email: "a@test.local"}), "/eeg/account/update",
      {username: "ott", firstname: "A", lastname: "O", email: "a@test.local"}],
  ])("%s posts what admin-backend expects", async (_, run, path, body) => {
    const fetchMock = vi.fn(async () => new Response('{"code":200,"message":""}'))
    vi.stubGlobal("fetch", fetchMock)
    await run()
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url.endsWith(path)).toBe(true)
    expect(init.method).toBe("POST")
    expect(JSON.parse(init.body as string)).toEqual(body)
  })

  it("searchAccounts sends the text in the body, not in the URL", async () => {
    const fetchMock = vi.fn(async () => new Response('{"accounts":[],"more":false}'))
    vi.stubGlobal("fetch", fetchMock)
    await expect(api.searchAccounts("anna@test")).resolves.toEqual({accounts: [], more: false})
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(url).toMatch(/\/eeg\/accounts\/search$/)
    expect(init.body).toBe('{"text":"anna@test"}')
  })

  it("fails with the code and text of a refusal", async () => {
    vi.stubGlobal("fetch", async () => new Response('{"code":409,"message":"gesperrt"}', {status: 409}))
    await expect(api.lockAccount("ott", true)).rejects.toMatchObject({code: 409, message: "gesperrt"})
  })
})
