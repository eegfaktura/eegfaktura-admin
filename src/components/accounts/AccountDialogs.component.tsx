import React, {FC, useEffect, useRef, useState} from "react";
import {useForm} from "react-hook-form";
import {Alert} from "@mui/material";
import {AccountUser, AccountView} from "../../model/eeg.model";
import {Api} from "../../services/eeg.service";
import FormInputComponent from "../form/FormInput.component";
import {EMAIL_RULE} from "../registration/AccountsEegProperties.component";
import AccountDialog, {AccountDialogProps} from "./AccountDialog.component";
import {accountName, canResendMail} from "./accountText";

type Props = AccountDialogProps & {account: AccountView}

// Locking and changing hold for the whole account: name its communities.
const AllEegs: FC<{account: AccountView}> = ({account}) => account.tenants.length > 1 ? (
  <Alert severity="warning">
    Das gilt für alle {account.tenants.length} EEGs des Accounts: {account.tenants.join(", ")}
  </Alert>
) : null

export const RemoveAccountDialog: FC<Props & {tenant: string}> = ({account, tenant, ...dialog}) => {
  // Is it the last account of the EEG that can log in (support accounts do not count)? Read when the dialog opens, for the search there is no list.
  const [last, setLast] = useState<boolean | "unknown" | undefined>()
  useEffect(() => {
    let open = true
    Api.eegService.getAccounts(tenant)
      .then(list => { if (open) setLast(!list.some(a => a.enabled && !a.passwordPending && !a.protected && a.username !== account.username)) })
      .catch(() => { if (open) setLast("unknown") })
    return () => { open = false }
  }, [tenant, account.username])

  const others = account.tenants.filter(t => t.toUpperCase() !== tenant.toUpperCase())
  return (
    <AccountDialog title="Zugang entfernen" confirm="Zugang entfernen" disabled={last === undefined} {...dialog}
                   run={async () => {
                     await Api.eegService.removeAccount(tenant, account.username)
                     return `${accountName(account)} hat keinen Zugang zu ${tenant} mehr.`
                   }}>
      <div>{accountName(account)} verliert den Zugang zu {tenant}.</div>
      <div>
        {others.length > 0
          ? `Der Zugang zu ${others.length === 1 ? "einer weiteren EEG" : `${others.length} weiteren EEGs`} bleibt: ${others.join(", ")}.`
          : "Der Account hat danach keine EEG mehr. Er bleibt bestehen; über „Account hinzufügen“ kann er mit derselben E-Mail-Adresse wieder eine EEG bekommen."}
      </div>
      {last === undefined && <div>Die anderen Accounts der EEG werden geprüft …</div>}
      {last === true && <Alert severity="warning">Danach hat niemand mehr Zugang zu dieser EEG.</Alert>}
      {last === "unknown" && (
        <Alert severity="warning">Es konnte nicht geprüft werden, ob danach noch jemand Zugang zu dieser EEG hat.</Alert>
      )}
    </AccountDialog>
  )
}

export const LockAccountDialog: FC<Props> = ({account, ...dialog}) => {
  const lock = account.enabled
  return (
    <AccountDialog title={lock ? "Account sperren" : "Account entsperren"} confirm={lock ? "Sperren" : "Entsperren"} {...dialog}
                   run={async () => {
                     await Api.eegService.lockAccount(account.username, lock)
                     return `Account von ${accountName(account)} ${lock ? "gesperrt" : "entsperrt"}.`
                   }}>
      {lock ? (
        <>
          <div>{accountName(account)} kann sich nicht mehr anmelden und wird abgemeldet.</div>
          <div>
            Auch registrierte Anbieter, denen die Person zugestimmt hat, verlieren den Zugriff. Nach dem Entsperren muss
            sie ihnen neu zustimmen.
          </div>
        </>
      ) : <div>{accountName(account)} kann sich wieder anmelden.</div>}
      <AllEegs account={account}/>
    </AccountDialog>
  )
}

export const EditAccountDialog: FC<Props> = ({account, ...dialog}) => {
  // names of their own: the page has a form with the same fields, and they become ids
  const {control, handleSubmit} = useForm<{edit: AccountUser}>({
    defaultValues: {edit: {firstname: account.firstname, lastname: account.lastname, email: account.email}}, mode: "all",
  })

  // an unconfirmed attempt may have changed the address: from then on it is always sent
  const emailTried = useRef(false)

  const save = async () => {
    let text: string | undefined
    await handleSubmit(async ({edit: values}) => {
      const user = {firstname: values.firstname.trim(), lastname: values.lastname.trim()}
      const email = values.email.trim()
      const newEmail = email.toLowerCase() !== account.email.toLowerCase()
      // only a changed address is sent: the one shown may be out of date
      emailTried.current ||= newEmail
      await Api.eegService.updateAccount(account.username, emailTried.current ? {...user, email} : user)
      text = `Account von ${`${user.firstname} ${user.lastname}`} geändert.`
      // Keycloak refuses the old link after a change of the address
      if (newEmail && account.passwordPending)
        text += " Der bisherige Link zum Setzen des Passworts gilt nicht mehr" +
          (canResendMail({...account, email}) ? ": bitte „Mail erneut senden“ verwenden." : ".")
    })()
    return text
  }

  return (
    <AccountDialog title="Account ändern" confirm="Speichern" run={save} {...dialog}>
      <FormInputComponent name="edit.firstname" label="Vorname" control={control} type="text"
                          rules={{validate: (v: string) => v.trim() !== "" || "Vorname fehlt"}}/>
      <FormInputComponent name="edit.lastname" label="Nachname" control={control} type="text"
                          rules={{validate: (v: string) => v.trim() !== "" || "Nachname fehlt"}}/>
      <FormInputComponent name="edit.email" label="E-Mail" control={control} type="text"
                          rules={{required: "E-Mail fehlt", pattern: EMAIL_RULE}}/>
      <div>Der Benutzername {account.username} bleibt. Die neue E-Mail-Adresse gilt als bestätigt.</div>
      <AllEegs account={account}/>
    </AccountDialog>
  )
}
