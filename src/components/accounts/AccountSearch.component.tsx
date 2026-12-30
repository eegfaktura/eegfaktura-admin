import React, {FC, FormEvent, useRef, useState} from "react";
import {Alert, Box, Button, TextField} from "@mui/material";
import {AccountSearch as Found} from "../../model/eeg.model";
import {Api} from "../../services/eeg.service";
import AccountTable from "./AccountTable.component";

const MIN_LENGTH = 3

// Accounts of all communities, also those without one.
const AccountSearch: FC = () => {
  const [text, setText] = useState("")
  // undefined while searching, null when it failed
  const [found, setFound] = useState<Found | null | undefined>()
  const [error, setError] = useState<string | undefined>()
  // the search the operator started last; 0: none yet. Dialog and outcome belong to it and stay when it is repeated.
  const [startedId, setStartedId] = useState(0)
  // refs: a call that ends late still sees the search of now
  const started = useRef({id: 0, text: ""})
  // only the answer to the latest request counts
  const latest = useRef(0)

  const load = (q: string) => {
    const current = ++latest.current
    setFound(undefined)
    setError(undefined)
    Api.eegService.searchAccounts(q)
      .then(r => { if (latest.current === current) setFound(r) })
      .catch(e => {
        if (latest.current !== current) return
        setFound(null)
        setError(`Suche fehlgeschlagen: ${e?.message ?? "unbekannter Fehler"}`)
      })
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const q = text.trim()
    if (q.length < MIN_LENGTH) return
    started.current = {id: started.current.id + 1, text: q}
    setStartedId(started.current.id)
    load(q)
  }

  const reload = (id: number, changed?: string) => {
    // a change that ends after another search was started
    if (started.current.id !== id) return
    // the old name or e-mail would no longer find a changed account
    if (changed) {
      started.current.text = changed
      setText(changed)
    }
    load(started.current.text)
  }

  return (
    <>
      <Box component="form" onSubmit={submit} sx={{display: "flex", gap: "8px", alignItems: "center"}}>
        <TextField label="Name, E-Mail oder Benutzername" value={text} onChange={e => setText(e.target.value)}
                   helperText={`mindestens ${MIN_LENGTH} Zeichen`} fullWidth/>
        <Button type="submit" variant="contained" disabled={text.trim().length < MIN_LENGTH}>Suchen</Button>
      </Box>
      {error && <Alert severity="error">{error}</Alert>}
      {found?.more && (
        <Alert severity="info">Es gibt mehr als {found.accounts.length} Treffer. Bitte genauer suchen.</Alert>
      )}
      {startedId > 0 && (
        <AccountTable key={startedId} accounts={found && found.accounts} reload={changed => reload(startedId, changed)}/>
      )}
    </>
  )
}

export default AccountSearch
