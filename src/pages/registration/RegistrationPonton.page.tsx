import React, {FC} from "react";
import {useForm} from "react-hook-form";
import {PontonRegister} from "../../model/eeg.model";
import {Box, Button, Typography} from "@mui/material";
import {StatusSnackbar} from "../../components/common/StatusSnackbar";
import {useTenantFromRcNumber} from "../../hooks/useTenantFromRcNumber";
import FormInputComponent from "../../components/form/FormInput.component";
import {Api, APIError} from "../../services/eeg.service";
import FormSelectComponent from "../../components/form/FormSelect.component";

const RegistrationPontonPage: FC = () => {
  const [open, setOpen] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [message, setMessage] = React.useState<{message: string, severity: "success" | "error" | "warning" | "info" | undefined}>({message: "", severity: "success"});

  const pontonReg: PontonRegister = {
    tenant: "", rcNumber: "", pontonInfo: {password: "", domain: "edanet.at", username: "", pontonCommType: "KEP"},
  } as PontonRegister

  const {handleSubmit, control, setValue, reset} = useForm<PontonRegister>({defaultValues: pontonReg})

  useTenantFromRcNumber(control, setValue)

  const onSubmit = (data: PontonRegister) => {
    setPending(true)
    Api.eegService.registerPonton(data)
      .then(r => {
        setMessage({message: "Ponton-Registrierung abgeschlossen.", severity: "success"})
        setOpen(true)
        reset()
      })
      .catch((e: APIError) => {
        console.error(e)
        setMessage({message: e.message || "Ponton-Registrierung fehlgeschlagen", severity: "error"})
        setOpen(true)
      })
      .finally(() => setPending(false))
  };

  return (
    <Box className={"flex-col-mgap"} sx={{p: 3}}>
      <StatusSnackbar open={open} onClose={() => setOpen(false)} severity={message.severity}>{message.message}</StatusSnackbar>

      <Typography variant="h5" component="h1">Ponton Verbindung</Typography>

      <FormInputComponent name={"rcNumber"} label="EEG RC-Nummer" control={control} type="text"
                          placeholder={"z.b. GC100100"} rules={{required: "RC-Nummer erforderlich"}}/>

      <FormInputComponent name={"tenant"} label="EEG Tenant" control={control} type="text"
                          placeholder={"z.b. GC100100-001"} rules={{required: "Tenant erforderlich"}}/>

      <FormSelectComponent control={control} label={"Ponton Kommunikation"} name={"pontonInfo.pontonCommType"} options={[
        {key: "KEP", value: "Kep Server"},
      ]}></FormSelectComponent>
      <div style={{flex: "0 1 40px"}}>
        <Box sx={{display: 'flex', flexDirection: 'row', pt: 2}}>
          <Box sx={{flex: '1 1 auto'}}/>
          <Button variant="contained" onClick={handleSubmit(onSubmit)} disabled={pending}>
            Speichern
          </Button>
        </Box>
      </div>
    </Box>
  )
}

export default RegistrationPontonPage;