import React, {FC, FormEvent, useRef, useState} from "react";
import {Alert, Box, Button, TextField} from "@mui/material";
import {AccountSearch as Found} from "../../model/eeg.model";
import {Api} from "../../services/eeg.service";
import AccountTable from "./AccountTable.component";

const MIN_LENGTH = 3

// Accounts of all communities, also those without one.
const AccountSearch: FC = () => {
  const [text, setText] = useState("")
  // the text of the shown result; undefined: nothing searched yet
  const [searched, setSearched] = useState<string | undefined>()
  const [found, setFound] = useState<Found | undefined>()
  const [error, setError] = useState<string | undefined>()
  // only the answer to the latest search counts
  const latest = useRef(0)

  const search = (q: string) => {
    const current = ++latest.current
    setSearched(q)
    setFound(undefined)
    setError(undefined)
    Api.eegService.searchAccounts(q)
      .then(r => { if (latest.current === current) setFound(r) })
      .catch(e => {
        if (latest.current !== current) return
        setFound({accounts: [], more: false})
        setError(`Suche fehlgeschlagen: ${e?.message ?? "unbekannter Fehler"}`)
      })
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (text.trim().length >= MIN_LENGTH) search(text.trim())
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
      {searched !== undefined && !error && <AccountTable key={searched} accounts={found?.accounts} reload={() => search(searched)}/>}
    </>
  )
}

export default AccountSearch
