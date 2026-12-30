import React, {FC, useState} from "react";
import {
  Alert, Button, Chip, CircularProgress, IconButton, Table, TableBody, TableCell, TableHead, TableRow
} from "@mui/material";
import {Close} from "@mui/icons-material";
import {AccountView} from "../../model/eeg.model";
import {Api, APIError} from "../../services/eeg.service";
import {accountName, accountState, canResendMail, mailErrorText} from "./accountText";
import {EditAccountDialog, LockAccountDialog, RemoveAccountDialog} from "./AccountDialogs.component";

interface Props {
  // undefined while loading, null when it failed (the parent says so); dialog and outcome stay either way
  accounts?: AccountView[] | null
  // the community the list belongs to; without it (search) every community of an account can be removed
  tenant?: string
  // load the list again; changed: the username of an account whose name or e-mail was changed
  reload: (changed?: string) => void
}

type Open = {account: AccountView} & ({dialog: "edit" | "lock"} | {dialog: "remove", tenant: string})

const AccountTable: FC<Props> = ({accounts, tenant, reload}) => {
  const [open, setOpen] = useState<Open | undefined>()
  const [mailPending, setMailPending] = useState(false)
  const [outcome, setOutcome] = useState<{ok: boolean, text: string} | undefined>()

  const resendMail = (account: AccountView) => {
    setMailPending(true)
    setOutcome(undefined)
    Api.eegService.resendPasswordMail(tenant ?? account.tenants[0], account.username)
      .then(() => setOutcome({ok: true, text: `Mail an ${account.email} gesendet. Der Link ist 3 Tage gültig.`}))
      .catch(e => {
        setOutcome({ok: false, text: mailErrorText(account.email, e)})
        // refused: the account changed since the list was loaded
        if (e instanceof APIError && e.code === 409) reload()
      })
      .finally(() => setMailPending(false))
  }

  const dialogProps = {
    onClose: () => setOpen(undefined),
    onChanged: (text?: string) => {
      setOutcome(text ? {ok: true, text} : undefined)
      reload(text && open?.dialog === "edit" ? open.account.username : undefined)
    },
  }

  const removeLabel = (a: AccountView, t: string) => `Zugang zu ${t} entfernen für ${a.username}`

  const eegs = (a: AccountView) => {
    if (tenant) return a.tenants.length
    if (a.tenants.length === 0) return "keine"
    return a.tenants.map(t => (
      <Chip key={t} label={t} size="small" sx={{mr: 0.5, mb: 0.5}}
            onDelete={a.protected ? undefined : () => setOpen({dialog: "remove", account: a, tenant: t})}
            deleteIcon={<Close role="button" aria-hidden={false} aria-label={removeLabel(a, t)}/>}/>
    ))
  }

  const actions = (a: AccountView) => (
    <>
      {canResendMail(a) && (
        <Button size="small" onClick={() => resendMail(a)} disabled={mailPending}
                aria-label={`Mail erneut senden an ${a.email}`}>
          Mail erneut senden
        </Button>
      )}
      {a.protected ? "nur in Keycloak änderbar" : (
        <>
          <Button size="small" onClick={() => setOpen({dialog: "edit", account: a})} aria-label={`${a.username} ändern`}>
            Ändern
          </Button>
          <Button size="small" onClick={() => setOpen({dialog: "lock", account: a})}
                  aria-label={`${a.username} ${a.enabled ? "sperren" : "entsperren"}`}>
            {a.enabled ? "Sperren" : "Entsperren"}
          </Button>
          {tenant && (
            <IconButton size="small" title="Zugang zu dieser EEG entfernen" aria-label={removeLabel(a, tenant)}
                        onClick={() => setOpen({dialog: "remove", account: a, tenant})}>
              <Close fontSize="small"/>
            </IconButton>
          )}
        </>
      )}
    </>
  )

  return (
    <>
      {accounts === undefined ? <CircularProgress size={24}/> : accounts === null ? null :
        accounts.length === 0 ? <div>Keine Accounts gefunden.</div> : (
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>Name</TableCell>
                <TableCell>E-Mail</TableCell>
                <TableCell>Benutzername</TableCell>
                <TableCell>EEGs</TableCell>
                <TableCell>Status</TableCell>
                <TableCell/>
              </TableRow>
            </TableHead>
            <TableBody>
              {accounts.map(a => (
                <TableRow key={a.username}>
                  <TableCell>{accountName(a)}</TableCell>
                  <TableCell>{a.email}</TableCell>
                  <TableCell>{a.username}</TableCell>
                  <TableCell>{eegs(a)}</TableCell>
                  <TableCell>{accountState(a)}</TableCell>
                  <TableCell>{actions(a)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      {outcome && <Alert severity={outcome.ok ? "success" : "error"}>{outcome.text}</Alert>}
      {open?.dialog === "remove" && <RemoveAccountDialog account={open.account} tenant={open.tenant} {...dialogProps}/>}
      {open?.dialog === "lock" && <LockAccountDialog account={open.account} {...dialogProps}/>}
      {open?.dialog === "edit" && <EditAccountDialog account={open.account} {...dialogProps}/>}
    </>
  )
}

export default AccountTable
