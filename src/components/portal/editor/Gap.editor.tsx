import {FC, useEffect, useRef, useState} from "react";
import {Alert, Box, Button, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle, Typography} from "@mui/material";
import {DatePicker} from "@mui/x-date-pickers";
import moment from "moment";
import {Gap, Metering} from "../../../model/eeg.model";
import {saveFailedMessage} from "../../../services/portal.service";
import {APIError} from "../../../services/api-error";

const DAY = "YYYY-MM-DD"
const SHOWN = "DD.MM.YYYY"
const shown = (day: string) => moment(day, DAY).format(SHOWN)

// The gaps of a metering point as the column shows them, "TT.MM.JJJJ – TT.MM.JJJJ" separated by ", " (as the customer app and the Excel notes)
export const formatGaps = (gaps?: Gap[]): string =>
  (gaps ?? []).map(g => `${shown(g.from)} – ${shown(g.to)}`).join(", ")

// The admin-backend answers a refused change with the status of the backend and, since admin-backend#66, its
// display text as {"message": ...} (APIError.detail). Only for 400 and 404 is that a German display text (backend#199);
// other statuses (older backend, proxies) and answers without a text are decided by the status.
// 501 now only means the backend does not know the update class, i.e. it is older than this dialog.
export const gapErrorMessage = (e: unknown, action: "change" | "delete" = "change"): string => {
  if (e instanceof APIError && e.detail && e.status === 404) return e.detail
  if (e instanceof APIError && e.detail && e.status === 400) return action === "delete" ? `Löschen fehlgeschlagen: ${e.detail}` : e.detail
  const text = e instanceof Error ? e.message : String(e)
  if (text.startsWith("404")) return "Lücke nicht gefunden – bitte neu laden"
  if (text.startsWith("501")) return "Diese Änderung kennt das Backend nicht – bitte Backend aktualisieren"
  if (action === "delete") return `Löschen fehlgeschlagen: ${text}`
  if (text.startsWith("400")) return "Ungültige Eingabe – bitte Zeitraum prüfen"
  return saveFailedMessage(e)
}

const GapRow: FC<{gap: Gap, busy: boolean, onSave: (from: string, to: string) => void, onDelete: () => void}> =
  ({gap, busy, onSave, onDelete}) => {
    const [from, setFrom] = useState<moment.Moment | null>(moment(gap.from, DAY))
    const [to, setTo] = useState<moment.Moment | null>(moment(gap.to, DAY))
    const valid = !!from?.isValid() && !!to?.isValid() && !from.isAfter(to, "day")
    const changed = !!from && !!to && (from.format(DAY) !== gap.from || to.format(DAY) !== gap.to)
    const slot = {textField: {size: "small" as const, sx: {width: 170}}}

    return (
      <Box sx={{display: "flex", alignItems: "center", gap: 1, marginY: 1}}>
        <DatePicker label="von" format={SHOWN} value={from} onChange={setFrom} slotProps={slot}/>
        <DatePicker label="bis" format={SHOWN} value={to} onChange={setTo} slotProps={slot}/>
        <Button disabled={busy || !changed || !valid}
                onClick={() => onSave(from!.format(DAY), to!.format(DAY))}>Speichern</Button>
        <Button color="error" disabled={busy} onClick={onDelete}>Löschen</Button>
      </Box>
    )
  }

// The supply gaps of one metering point: change or delete (no new gap). The calls return the metering point read back.
export const GapDialog: FC<{
  row?: Metering,
  onClose: () => void,
  onChange: (gapFrom: string, from: string, to: string) => Promise<unknown>,
  onDelete: (gapFrom: string) => Promise<unknown>,
}> = ({row, onClose, onChange, onDelete}) => {
  const [error, setError] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [confirm, setConfirm] = useState<Gap>()
  const [confirmOpen, setConfirmOpen] = useState(false)
  // closed while the dialog fades out: the row stays until it is gone (onExited), as in Meter.editor
  const [kept, setKept] = useState<Metering>()
  // counts the openings and closings: the result of a request for a dialog closed meanwhile is ignored
  const opening = useRef(0)

  const meteringPoint = row?.meteringPoint
  useEffect(() => {
    opening.current++
    if (meteringPoint) {
      setError(undefined)
      setBusy(false)
      setConfirmOpen(false)
    }
  }, [meteringPoint])
  useEffect(() => { if (row) setKept(row) }, [row])

  const run = async (action: "change" | "delete", call: () => Promise<unknown>) => {
    const owner = opening.current
    setBusy(true)
    setError(undefined)
    try {
      await call()
    } catch (e) {
      if (owner === opening.current) setError(gapErrorMessage(e, action))
    } finally {
      if (owner === opening.current) setBusy(false)
    }
  }

  const shownRow = row ?? kept
  const gaps = shownRow?.gaps ?? []
  return (
    <>
      <Dialog open={!!row} onClose={onClose} maxWidth="md" fullWidth
              TransitionProps={{onExited: () => { if (!row) setKept(undefined) }}}>
        <DialogTitle>Versorgungslücken – {shownRow?.meteringPoint}</DialogTitle>
        <DialogContent>
          <Typography variant="body2" color="text.secondary">
            Nur korrigieren, wenn das Abmelde- oder Aktivierungsdatum beim Netzbetreiber nachweislich anders ist.
          </Typography>
          {error && <Alert severity="error" sx={{marginY: 1}}>{error}</Alert>}
          {gaps.length === 0 && <Typography marginY={1}>Keine Lücken</Typography>}
          {gaps.map(g => (
            <GapRow key={`${g.from}_${g.to}`} gap={g} busy={busy}
                    onSave={(from, to) => run("change", () => onChange(g.from, from, to))}
                    onDelete={() => { setConfirm(g); setConfirmOpen(true) }}/>
          ))}
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose}>Schließen</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={confirmOpen} onClose={() => setConfirmOpen(false)}>
        <DialogTitle>Lücke löschen</DialogTitle>
        <DialogContent>
          <DialogContentText>
            Lücke {confirm ? `${shown(confirm.from)} – ${shown(confirm.to)}` : ""} wirklich löschen? Werte in diesem
            Zeitraum zählen danach wieder normal bzw. als L0.
          </DialogContentText>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirmOpen(false)}>Abbrechen</Button>
          <Button color="error" onClick={() => {
            const gap = confirm!
            setConfirmOpen(false)
            run("delete", () => onDelete(gap.from))
          }}>Löschen</Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
