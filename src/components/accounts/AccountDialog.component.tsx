import React, {FC, ReactNode, useState} from "react";
import {Alert, Button, Dialog, DialogActions, DialogContent, DialogTitle} from "@mui/material";
import {changeErrorText} from "./accountText";

export interface AccountDialogProps {
  // a change was made (text says which), or may have been made
  onChanged: (text?: string) => void
  onClose: () => void
}

interface Props extends AccountDialogProps {
  title: string
  confirm: string
  children: ReactNode
  disabled?: boolean
  // makes the change and answers with the text for the page; undefined: nothing was sent, e.g. invalid input
  run: () => Promise<string | undefined>
}

// The frame of the account dialogs: one change at a time; a failed one stays open with the reason.
const AccountDialog: FC<Props> = ({title, confirm, children, disabled, run, onChanged, onClose}) => {
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | undefined>()

  const submit = async () => {
    setPending(true)
    setError(undefined)
    try {
      const text = await run()
      if (text !== undefined) {
        onChanged(text)
        onClose()
        return
      }
    } catch (e) {
      setError(changeErrorText(e))
      // the account differs from the list, or the change may have been made
      onChanged()
    }
    setPending(false)
  }

  return (
    <Dialog open onClose={() => !pending && onClose()} fullWidth maxWidth="sm">
      <DialogTitle>{title}</DialogTitle>
      <DialogContent className={"flex-col-mgap"}>
        {children}
        {error && <Alert severity="error">{error}</Alert>}
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} disabled={pending}>Abbrechen</Button>
        <Button variant="contained" onClick={submit} disabled={pending || disabled}>{confirm}</Button>
      </DialogActions>
    </Dialog>
  )
}

export default AccountDialog
