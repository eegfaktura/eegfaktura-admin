import {FC, FormEvent} from "react";
import {
  Alert,
  Button, Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormControlLabel,
  FormLabel,
  Radio,
  PaperProps, RadioGroup
} from "@mui/material";
import {Controller, useForm} from "react-hook-form";
import {Metering} from "../../../model/eeg.model";
import {create} from "zustand";
import {submitAndClose} from "../../common/submitAndClose";
import DayPickerField from "../../form/DayPickerField.component";
import {rejectInvalidDate} from "./day";

// What a dialog changes of a metering point: the process state, or one of its dates
export type MeterEdit = "processState" | "activeSince" | "inactiveSince"

const EDITS = {
  processState: {label: "Prozessstatus", header: "Prozessstatus ändern"},
  activeSince: {label: "Aktiv seit", header: "Aktiv seit ändern"},
  inactiveSince: {label: "Inaktiv seit", header: "Inaktiv seit ändern"},
}

type MeterEditDialogState = {
  // counts the openings: every opening starts a form of its own, so nothing of a cancelled edit is left in it
  opened: number
  // closed while the dialog fades out: row and edit stay until it is gone (onExited)
  open: boolean
  row?: Metering
  edit?: MeterEdit
  onClose: () => void;
  onUpdate: (data: Metering) => Promise<unknown> | void;
  error?: string;
  pending?: boolean;
}

const useMeterEditDialogStore = create<MeterEditDialogState>((set) => ({
  opened: 0,
  open: false,
  onUpdate: (data: Metering) => {},
  onClose: () => set({open: false, error: undefined})
}))

export const openMeterDialog = (row: Metering, edit: MeterEdit, onUpdate: (data: Metering) => Promise<unknown> | void) => {
  useMeterEditDialogStore.setState(state => ({opened: state.opened + 1, open: true, row, edit, onUpdate, error: undefined, pending: false}));
}

export const MeterEditDialog: FC = () => {
  const opened = useMeterEditDialogStore(state => state.opened);
  return <MeterEditForm key={opened}/>
}

const MeterEditForm: FC = () => {
  const {open, row, edit, onUpdate, onClose, error, pending} = useMeterEditDialogStore();

  const { handleSubmit, control } = useForm<Metering>({defaultValues: row ? {...row} : undefined});

  return (
    <Dialog open={open} onClose={onClose}
            TransitionProps={{onExited: () => useMeterEditDialogStore.setState(state => state.open ? state : {row: undefined, edit: undefined})}}
            // MUI 5.14 types PaperProps without `component`; Paper renders the form at runtime.
            PaperProps={{
              component: 'form',
              onSubmit: async (event: FormEvent) => {
                event.preventDefault();
                await submitAndClose(useMeterEditDialogStore, "onUpdate", () => handleSubmit(onUpdate, rejectInvalidDate)(event), onClose)
              },
            } as Partial<PaperProps>}
    >
      <DialogTitle>{edit ? EDITS[edit].header : ""}</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error">{error}</Alert>}
        <FormControl>
          {edit === "processState" ? (
            <>
              <FormLabel id="process-state-label">Prozessstatus</FormLabel>
              <Controller
                rules={{ required: true }}
                control={control}
                name="processState"
                render={({ field }) => (
                  <RadioGroup aria-labelledby="process-state-label" {...field}>
                    <FormControlLabel value="ACTIVE" control={<Radio />} label="Aktiv" />
                    {field.value === 'ACTIVE' && <DayPickerField control={control} name="activeSince" label="Aktiv seit"/>}
                    <FormControlLabel value="INACTIVE" control={<Radio />} label="Inaktiv" />
                    {field.value === 'INACTIVE' && <DayPickerField control={control} name="inactiveSince" label="Inaktiv seit"/>}
                    <FormControlLabel value="INIT" control={<Radio />} label="Registrierung noch nicht gestartet" />
                    <FormControlLabel value="PENDING" control={<Radio />} label="Warte auf Zustimmung" />
                    <FormControlLabel value="APPROVED" control={<Radio />} label={"Warte auf Abschluss"} />
                  </RadioGroup>)} />
            </>
          ) : edit ? (
            <DayPickerField control={control} name={edit} label={EDITS[edit].label}/>
          ) : null}
        </FormControl>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Abbrechen</Button>
        <Button type="submit" disabled={pending}>Speichern</Button>
      </DialogActions>
    </Dialog>
  )
}
