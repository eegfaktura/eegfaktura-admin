import {APIError} from "../../services/eeg.service";
import {AccountResult, AccountView} from "../../model/eeg.model";

export const accountName = (a: AccountView): string => `${a.firstname} ${a.lastname}`.trim() || a.username

export const resultText = (r: AccountResult): string => {
  switch (r.status) {
    case "created":
      return r.mailFailed
        ? `Account für ${r.email} angelegt, aber die Mail zum Setzen des Passworts konnte nicht gesendet werden. Bitte später „Mail erneut senden“ verwenden.`
        : `Account für ${r.email} angelegt. Keycloak schickt eine Mail, um das Passwort zu setzen (Link 3 Tage gültig); ` +
          `solange es nicht gesetzt ist, zeigt die Liste „Passwort noch nicht gesetzt“.`
    case "linked":
      return `${r.email} hatte schon einen Account: die EEG wurde dort ergänzt.` +
        (r.message ? ` ${r.message}` : "") +
        (r.mailFailed ? " Die Mail zum Setzen des Passworts konnte nicht gesendet werden. Bitte später „Mail erneut senden“ verwenden." : "")
    default:
      return `Account für ${r.email} konnte nicht angelegt werden${r.message ? `: ${r.message}` : "."}`
  }
}

export const accountState = (a: AccountView): string =>
  !a.enabled ? "gesperrt" : a.passwordPending ? "Passwort noch nicht gesetzt" : "aktiv"

// The mail can be sent again as long as the person has not set their password (platform#325). The admin-backend wants
// one of the account's communities with it.
export const canResendMail = (a: AccountView): boolean =>
  a.enabled && a.passwordPending && a.email !== "" && a.tenants.length > 0

// An answer of the admin-backend itself (its code in the body); after a timeout or a lost connection nobody knows
// whether it was done.
const refused = (e: any): boolean => e instanceof APIError && [400, 409, 502].includes(e.code)

export const mailErrorText = (email: string, e: any): string =>
  refused(e)
    ? `Mail an ${email} nicht gesendet: ${e.message}`
    : `Keine Bestätigung vom Server (${e?.message ?? "unbekannter Fehler"}). Die Mail an ${email} wurde evtl. trotzdem gesendet.`

export const changeErrorText = (e: any): string =>
  // 502: Keycloak did not confirm it, the text of the admin-backend says so
  refused(e)
    ? (e.code === 502 ? e.message : `Nicht geändert: ${e.message}`)
    : `Keine Bestätigung vom Server (${e?.message ?? "unbekannter Fehler"}). Die Änderung wurde evtl. trotzdem gemacht.`
