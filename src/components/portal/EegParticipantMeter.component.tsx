import {FC, useState} from "react";
import {Metering} from "../../model/eeg.model";
import {Box} from "@mui/material";

import {DataGrid, GridColDef, GridRenderCellParams, useGridApiRef} from "@mui/x-data-grid";
import {Api} from "../../services/eeg.service";
import {AdminUpdateData} from "../../model/admin.model";
import {useParticipantContext} from "./context/participant.context";
import {CellEditElement} from "./editor/CellEdit.element";
import {dayToEpochMs, formatDay} from "./editor/day";
import {MeterEdit, MeterEditDialog, openMeterDialog} from "./editor/Meter.editor";
import {GapDialog, formatGaps} from "./editor/Gap.editor";
import {processStateLabel} from "../../model/displayLabels";

const UPDATE_CLASS: Record<MeterEdit, string> = {
  processState: "PROCESSSTATUS",
  activeSince: "ACTIVESINCE",
  inactiveSince: "INACTIVESINCE",
}

// The change of one metering point: its row as it was and the form data of the dialog
export const meterUpdate = (row: Metering, edit: MeterEdit, meter: Metering) => {
  const value: Record<string, any> = edit === "processState" ? {processState: meter.processState} : {}
  if (edit === "activeSince" || (edit === "processState" && meter.processState === 'ACTIVE')) {
    value.activeSince = dayToEpochMs(meter.activeSince, row.activeSince)
  }
  if (edit === "inactiveSince" || (edit === "processState" && meter.processState === 'INACTIVE')) {
    value.inactiveSince = dayToEpochMs(meter.inactiveSince, row.inactiveSince)
  }
  return {tenant: row.tenant!, participantId: row.participantId, meteringPoint: row.meteringPoint, value} as AdminUpdateData
}

// A cell with its edit button; the dialog changes the row and sends the change
const MeterEditCell: FC<{params: GridRenderCellParams<Metering, any>, edit: MeterEdit}> = ({params, edit}) => {
  const {updateMeter} = useParticipantContext()

  // returned so the dialog waits for it; a failure keeps the entered value and shows the error there
  const onUpdate = (meter: Metering) =>
    Api.portalService.changeProcessState(UPDATE_CLASS[edit], meterUpdate(params.row, edit, meter))
      .then(row => updateMeter(row))

  return <CellEditElement params={params} onStartEdit={() => openMeterDialog(params.row, edit, onUpdate)}/>
}

const EegParticipantMeterComponent: FC = () => {

  const apiRef = useGridApiRef()

  const {selectedMeters, selectedParticipant, updateMeter} = useParticipantContext()
  const [gapMeter, setGapMeter] = useState<string>()

  // the dialog changes or deletes one gap; the answer is the metering point read back, the row takes it over
  const sendGap = (row: Metering, value: Record<string, any>) =>
    Api.portalService.changeProcessState("SUPPLYGAP",
      {tenant: row.tenant!, participantId: row.participantId, meteringPoint: row.meteringPoint, value})
      .then(updated => updateMeter(updated))
  const gapRow = selectedMeters?.find(m => m.meteringPoint === gapMeter)

  const columns: GridColDef<Metering>[] = [
    { field: 'meteringPoint', headerName: 'Zählpunkt', flex: 1.5},
    { field: 'direction', headerName: 'Richtung', flex: 0.7 },
    { field: 'status', headerName: 'Zustand', flex: 0.7 },
    {
      field: 'processState',
      headerName: 'Prozessstatus',
      description: 'Nicht sortierbar',
      sortable: false,
      flex: 1,
      valueFormatter: params => processStateLabel(params?.value),
      renderCell: (params: GridRenderCellParams<Metering, string>) => <MeterEditCell params={params} edit="processState"/>
    },
    { field: 'activeSince', headerName: 'Aktiv', flex: 0.5,
      renderCell: (params:GridRenderCellParams<Metering, string>) =>
        <MeterEditCell params={params} edit="activeSince"/>,
      valueFormatter: params => formatDay(params?.value)
    },
    { field: 'inactiveSince', headerName: 'Inaktiv', flex: 0.5,
      renderCell: (params:GridRenderCellParams<Metering, string>) =>
        <MeterEditCell params={params} edit="inactiveSince"/>,
      valueFormatter: params => formatDay(params?.value)
    },
    { field: 'gaps', headerName: 'Lücken', flex: 1.2, sortable: false,
      valueGetter: params => formatGaps(params.row.gaps),
      renderCell: (params: GridRenderCellParams<Metering, string>) =>
        <CellEditElement params={{...params, formattedValue: params.value || "–"}} onStartEdit={() => setGapMeter(params.row.meteringPoint)}/>
    },
  ];

  if (selectedMeters === undefined || selectedMeters.length === 0) {
    return <></>
  }

  return (
    <Box marginY={2}>
      <div>{selectedParticipant?.firstName} {selectedParticipant?.lastName}</div>
      <Box sx={{ height: '50%', width: '100%', display: 'flex' }}>
        <DataGrid
          apiRef={apiRef}
          rows={selectedMeters}
          columns={columns}
          initialState={{
            pagination: {
              paginationModel: {
                pageSize: 5,
              },
            },
            columns: {
              columnVisibilityModel: {
                id: false,
              },
            },
          }}
          pageSizeOptions={[5]}
          rowHeight={35}
          getRowId={(row) => row.meteringPoint}
        />
        <MeterEditDialog />
        <GapDialog row={gapRow} onClose={() => setGapMeter(undefined)}
                   onChange={(gapFrom, from, to) => sendGap(gapRow!, {gapFrom, from, to})}
                   onDelete={gapFrom => sendGap(gapRow!, {gapFrom})}/>
      </Box>
    </Box>
  )
}

export default EegParticipantMeterComponent;