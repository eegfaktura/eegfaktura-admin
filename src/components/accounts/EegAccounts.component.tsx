import React, {FC, useEffect, useRef, useState} from "react";
import {useForm} from "react-hook-form";
import {Alert, Autocomplete, Box, Button, TextField, Typography} from "@mui/material";
import FormInputComponent from "../form/FormInput.component";
import {EMAIL_RULE} from "../registration/AccountsEegProperties.component";
import {Api} from "../../services/eeg.service";
import {AccountResult, AccountUser, AccountView, EegMember} from "../../model/eeg.model";
import AccountTable from "./AccountTable.component";
import {resultText} from "./accountText";

const emptyUser: AccountUser = {firstname: "", lastname: "", email: ""}

// The logins of a community (platform#166), all with the same rights as the operator's.
const EegAccounts: FC = () => {
  const [eegs, setEegs] = useState<EegMember[]>([])
  const [eeg, setEeg] = useState<EegMember | null>(null)
  const [accounts, setAccounts] = useState<AccountView[] | null | undefined>()
  const [loadError, setLoadError] = useState<string | undefined>()
  const [result, setResult] = useState<AccountResult | undefined>()
  const [pending, setPending] = useState(false)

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
    // a change that ends after another community was chosen
    if (selected.current !== tenant) return
    const load = ++latestLoad.current
    setAccounts(undefined)
    setLoadError(undefined)
    Api.eegService.getAccounts(tenant)
      .then(list => { if (latestLoad.current === load) setAccounts(list) })
      .catch(() => {
        if (latestLoad.current !== load) return
        setAccounts(null)
        setLoadError("Accounts konnten nicht geladen werden")
      })
  }

  useEffect(() => {
    selected.current = eeg?.tenant
    setResult(undefined)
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

  return (
    <>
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
          <AccountTable key={eeg.tenant} tenant={eeg.tenant} accounts={accounts} reload={() => loadAccounts(eeg.tenant)}/>

          <Typography variant="h6" component="h2">Account hinzufügen</Typography>
          <div>
            Die Person bekommt dieselben Rechte wie die anderen Accounts der EEG und eine Mail, um ihr Passwort zu
            setzen. Der Link darin ist 3 Tage gültig; danach „Mail erneut senden“ verwenden. Hat die E-Mail-Adresse
            schon einen Account, wird die EEG dort ergänzt.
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
            <Alert severity={result.status === "failed" ? "error" : result.mailFailed || result.message ? "warning" : "success"}>
              {resultText(result)}
            </Alert>
          )}
        </>
      )}
    </>
  )
}

export default EegAccounts
