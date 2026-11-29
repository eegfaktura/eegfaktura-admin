import React, {FC, useContext, useEffect} from "react";
import {useFormContext, useWatch} from "react-hook-form";
import FormInputComponent from "../form/FormInput.component";
import FormSelectComponent from "../form/FormSelect.component";
import {AREA_OPTIONS} from "../../model/area";
import {
  Box, Typography,
} from "@mui/material";

import "../component.scss"
import ExcelUploader from "../common/ExcelUploader";
import {legalForArea, RegistrationContext} from "../../hooks/RegistrationContext";

const CommonEegPropertiesComponent: FC = () => {

  const {onLoad} = useContext(RegistrationContext)

  const {control, setValue, getFieldState} = useFormContext()

  const rcNr = useWatch({control: control, name: "rcNumber"})
  useEffect(() => {
    setValue("tenant", rcNr)
  }, [rcNr, setValue]);

  // the legal form follows the type (platform#287: GEA and P2P need no legal entity), until it is chosen by hand
  const area = useWatch({control: control, name: "grid.area"})
  useEffect(() => {
    if (!getFieldState("businessInfo.legal").isDirty) {
      setValue("businessInfo.legal", legalForArea(area))
    }
  }, [area, setValue, getFieldState]);

  return (
    <Box className={"flex-col-mgap"} style={{padding: "16px"}} bgcolor={"background.paper"}>
      {/*<CorePageTemplate>*/}
      <Box sx={{display: "flex", justifyContent: "space-between", flexDirection: "row", alignItems: "center"}}>
        <Typography variant="h5" component="h1">Allgemeine Einstellungen Erneuerbarer Energie Gemeinschaften</Typography>
        <ExcelUploader onLoad={(f: string,  d: Record<string, any>[]) => {
          onLoad(f, d)
        }}/>
      </Box>
      <FormInputComponent name={"name"} label="Kurzname" control={control} rules={{required: "Name fehlt"}} type="text"
                          placeholder="Kurzname der EEG"/>
      <FormInputComponent name={"description"} label="EEG Beschreibung" control={control}
                          rules={{required: "Name fehlt"}} type="text" placeholder="Kurzbeschreibung der EEG"/>
      <FormInputComponent name={"rcNumber"} label="RC-Nummer" control={control} rules={{
        required: "RC-Nummer fehlt",
        pattern: {value: /^[A-Za-z0-9]*$/, message: "Tenant darf nur Zeichen und Ziffern enthalten"}
      }} type="text"/>
      <FormInputComponent name={"tenant"} label="Tenant" control={control} rules={{
        required: "Tenant fehlt",
        pattern: {value: /^[A-Za-z0-9-_]*$/, message: "Tenant darf nur Zeichen, Ziffern sowie _ oder - enthalten"}
      }} type="text"/>
      <FormInputComponent name={"communityId"} label="Gemeinschafts-ID" control={control}
                          rules={{required: "Gemeinschafts-ID fehlt"}} type="text"/>

      <FormSelectComponent label={"Abrechnungszeitraum"} placeholder={"Abrechnungszeitraum"} control={control}
                           name={"businessInfo.settlementInterval"} options={[
        {key: "MONTHLY", value: "Monatlich"},
        {key: "QUARTER", value: "Vierteljährlich"},
        {key: "BIANNUAL", value: "Halbjährlich"},
        {key: "ANNUAL", value: "Jährlich"},
      ]}/>

      <FormSelectComponent name={"businessInfo.legal"} label="Rechtsform" control={control} options={[
        {key: "verein", value: "Verein"},
        {key: "genossenschaft", value: "Genossenschaft"},
        {key: "gesellschaft", value: "Gesellschaft"},
        {key: "keine", value: "Keine"}]}/>
      {/* new communities only with dynamic allocation (platform#229, E6) */}
      <FormSelectComponent name={"grid.allocation"} label="Verteilung" control={control} options={[
        {key: "DYNAMIC", value: "Dynamisch"}]} placeholder="Verteilung"
                           rules={{required: "Neue Gemeinschaften können nur mit dynamischer Aufteilung registriert werden."}}/>
      <FormSelectComponent name={"grid.area"} label="Region" control={control} options={AREA_OPTIONS}
                           rules={{required: "Typ der Gemeinschaft unbekannt, bitte wählen"}} placeholder="Region"/>
    </Box>

  )
}

export default CommonEegPropertiesComponent;