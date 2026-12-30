import React, {FC, useEffect, useRef, useState} from "react";
import {useForm} from "react-hook-form";
import {
  Alert, Autocomplete, Box, Button, CircularProgress, Table, TableBody, TableCell, TableHead, TableRow, TextField,
  Typography
} from "@mui/material";
import FormInputComponent from "../../components/form/FormInput.component";
import {EMAIL_RULE} from "../../components/registration/AccountsEegProperties.component";
import {Api, APIError} from "../../services/eeg.service";
import {AccountResult, AccountUser, AccountView, EegMember} from "../../model/eeg.model";

const emptyUser: AccountUser = {firstname: "", lastname: "", email: ""}

export const resultText = (r: AccountResult): string => {
  switch (r.status) {
    case "created":
      return `Account für ${r.email} angelegt. Keycloak schickt eine Mail, um das Passwort zu setzen (Link 7 Tage gültig); ` +
        `solange es nicht gesetzt ist, zeigt die Liste „Passwort noch nicht gesetzt“.`
    case "linked":
      return `${r.email} hatte schon einen Account: die EEG wurde dort ergänzt.`
    default:
      return `Account für ${r.email} konnte nicht angelegt werden${r.message ? `: ${r.message}` : "."}`
  }
}

export const accountState = (a: AccountView): string =>
  !a.enabled ? "deaktiviert" : a.passwordPending ? "Passwort noch nicht gesetzt" : "aktiv"

// The mail can be sent again as long as the person has not set their password (platform#325)
const canResendMail = (a: AccountView): boolean => a.enabled && a.passwordPending && a.email !== ""

// Only the admin-backend's own answer (its code in the body) says that no mail was sent; after a timeout or a lost
// connection it may have been.
const mailErrorText = (email: string, e: any): string =>
  e instanceof APIError && [400, 409, 502].includes(e.code)
    ? `Mail an ${email} nicht gesendet: ${e.message}`
    : `Keine Bestätigung vom Server (${e?.message ?? "unbekannter Fehler"}). Die Mail an ${email} wurde evtl. trotzdem gesendet.`

// Further logins of a community (platform#166), all with the same rights as the operator's. Removing a login is
// done in Keycloak.
const RegistrationAccountsPage: FC = () => {
  const [eegs, setEegs] = useState<EegMember[]>([])
  const [eeg, setEeg] = useState<EegMember | null>(null)
  const [accounts, setAccounts] = useState<AccountView[] | undefined>()
  const [loadError, setLoadError] = useState<string | undefined>()
  const [result, setResult] = useState<AccountResult | undefined>()
  const [pending, setPending] = useState(false)
  const [mailPending, setMailPending] = useState(false)
  const [mailResult, setMailResult] = useState<{ok: boolean, text: string} | undefined>()

  const {control, handleSubmit, reset} = useForm<AccountUser>({defaultValues: emptyUser, mode: "all"})
  // the list is slow (all Keycloak users): only the answer to the latest request counts
  const selected = useRef<string | undefined>()
  const latestLoad = useRef(0)

  useEffect(() => {
    Api.eegService.getEeg()
      .then(list => setEegs([...(list ?? [])].sort((a, b) => a.tenant.localeCompare(b.tenant))))
      .catch(() => setLoadError("EEGs konnten nicht geladen werden"))
  }, []);

  const loadAccounts = (tenant: string) => {
    const load = ++latestLoad.current
    setAccounts(undefined)
    setLoadError(undefined)
    Api.eegService.getAccounts(tenant)
      .then(list => { if (latestLoad.current === load) setAccounts(list) })
      .catch(() => {
        if (latestLoad.current !== load) return
        setAccounts([])
        setLoadError("Accounts konnten nicht geladen werden")
      })
  }

  useEffect(() => {
    selected.current = eeg?.tenant
    setResult(undefined)
    setMailResult(undefined)
    if (eeg) loadAccounts(eeg.tenant)
    else latestLoad.current++
  }, [eeg]);

  const onSubmit = (user: AccountUser) => {
    if (!eeg) return
    setPending(true)
    const trimmed = {firstname: user.firstname.trim(), lastname: user.lastname.trim(), email: user.email.trim()}
    const tenant = eeg.tenant
    Api.eegService.addAccount(tenant, trimmed)
      .then(r => {
        if (selected.current !== tenant) return
        setResult(r)
        if (r.status !== "failed") {
          reset(emptyUser)
          loadAccounts(tenant)
        }
      })
      .catch(e => {
        if (selected.current === tenant) setResult({email: trimmed.email, status: "failed", message: e?.message ?? ""})
      })
      .finally(() => setPending(false))
  }

  const resendMail = (account: AccountView) => {
    if (!eeg) return
    const tenant = eeg.tenant
    setMailPending(true)
    setMailResult(undefined)
    Api.eegService.resendPasswordMail(tenant, account.username)
      .then(() => {
        if (selected.current === tenant)
          setMailResult({ok: true, text: `Mail an ${account.email} gesendet. Der Link ist 7 Tage gültig.`})
      })
      .catch(e => {
        if (selected.current !== tenant) return
        setMailResult({ok: false, text: mailErrorText(account.email, e)})
        // refused: the account changed since the list was loaded
        if (e instanceof APIError && e.code === 409) loadAccounts(tenant)
      })
      .finally(() => setMailPending(false))
  }

  return (
    <Box className={"flex-col-mgap"} sx={{p: 3}}>
      <Typography variant="h5" component="h1">EEG Accounts</Typography>
      <Autocomplete
        options={eegs}
        value={eeg}
        onChange={(_, v) => setEeg(v)}
        getOptionLabel={o => `${o.tenant} – ${o.name}`}
        isOptionEqualToValue={(o, v) => o.tenant === v.tenant}
        renderInput={params => <TextField {...params} label="EEG"/>}
      />
      {loadError && <Alert severity="error">{loadError}</Alert>}

      {eeg && (
        <>
          <Typography variant="h6" component="h2">Accounts mit Zugang zu {eeg.tenant}</Typography>
          {accounts === undefined ? <CircularProgress size={24}/> :
            accounts.length === 0 ? <div>Keine Accounts gefunden.</div> : (
              <Table size="small">
                <TableHead>
                  <TableRow>
                    <TableCell>Name</TableCell>
                    <TableCell>E-Mail</TableCell>
                    <TableCell>Benutzername</TableCell>
                    <TableCell>Status</TableCell>
                    <TableCell/>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {accounts.map(a => (
                    <TableRow key={a.username}>
                      <TableCell>{`${a.firstname} ${a.lastname}`.trim()}</TableCell>
                      <TableCell>{a.email}</TableCell>
                      <TableCell>{a.username}</TableCell>
                      <TableCell>{accountState(a)}</TableCell>
                      <TableCell>
                        {canResendMail(a) && (
                          <Button size="small" onClick={() => resendMail(a)} disabled={mailPending}
                                  aria-label={`Mail erneut senden an ${a.email}`}>
                            Mail erneut senden
                          </Button>
                        )}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          {mailResult && <Alert severity={mailResult.ok ? "success" : "error"}>{mailResult.text}</Alert>}

          <Typography variant="h6" component="h2">Account hinzufügen</Typography>
          <div>
            Die Person bekommt dieselben Rechte wie die anderen Accounts der EEG und eine Mail, um ihr Passwort zu
            setzen. Der Link darin ist 7 Tage gültig; danach „Mail erneut senden“ verwenden. Hat die E-Mail-Adresse
            schon einen Account, wird die EEG dort ergänzt. Entfernen eines Accounts geht in Keycloak.
          </div>
          <FormInputComponent name="firstname" label="Vorname" control={control} type="text"
                              rules={{required: "Vorname fehlt"}}/>
          <FormInputComponent name="lastname" label="Nachname" control={control} type="text"
                              rules={{required: "Nachname fehlt"}}/>
          <FormInputComponent name="email" label="E-Mail" control={control} type="text"
                              rules={{required: "E-Mail fehlt", pattern: EMAIL_RULE}}/>
          <Box>
            <Button variant="contained" onClick={handleSubmit(onSubmit)} disabled={pending}>
              Account hinzufügen
            </Button>
          </Box>
          {result && (
            <Alert severity={result.status === "failed" ? "error" : "success"}>{resultText(result)}</Alert>
          )}
        </>
      )}
    </Box>
  )
}

export default RegistrationAccountsPage
