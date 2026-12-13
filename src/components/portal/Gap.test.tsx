import React from "react";
import {render, screen, waitFor, within, fireEvent} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {LocalizationProvider} from "@mui/x-date-pickers";
import {AdapterMoment} from "@mui/x-date-pickers/AdapterMoment";
import {GapDialog, formatGaps, gapErrorMessage} from "./editor/Gap.editor";
import EegParticipantMeterComponent from "./EegParticipantMeter.component";
import {Api} from "../../services/eeg.service";
import {Metering} from "../../model/eeg.model";

const row = {tenant: "TE100002", participantId: "p1", meteringPoint: "AT0001",
  gaps: [{from: "2026-03-01", to: "2026-03-10"}, {from: "2026-05-01", to: "2026-05-02"}]} as Metering

const context = vi.hoisted(() => ({value: {} as any}))
vi.mock("./context/participant.context", () => ({useParticipantContext: () => context.value}))

// jsdom has no layout, so the real grid renders no columns: this one renders the cells of our column definitions
vi.mock("@mui/x-data-grid", async (importOriginal) => ({
  ...await importOriginal<typeof import("@mui/x-data-grid")>(),
  DataGrid: ({rows, columns}: any) => <div>{rows.map((row: any) => columns.map((colDef: any) => {
    const value = colDef.valueGetter ? colDef.valueGetter({row}) : row[colDef.field]
    const formattedValue = colDef.valueFormatter ? colDef.valueFormatter({value}) : value
    return <div key={row.meteringPoint + colDef.field}>
      {colDef.renderCell ? colDef.renderCell({row, field: colDef.field, value, formattedValue, colDef}) : formattedValue}
    </div>
  }))}</div>,
}))

const dialog = (props: Partial<React.ComponentProps<typeof GapDialog>> = {}) =>
  render(<LocalizationProvider dateAdapter={AdapterMoment}>
    <GapDialog row={row} onClose={() => {}} onChange={() => Promise.resolve()} onDelete={() => Promise.resolve()} {...props}/>
  </LocalizationProvider>)

const firstRow = () => screen.getAllByRole("button", {name: "Speichern"})[0]
const setFrom = (value: string) => fireEvent.change(screen.getAllByLabelText("von")[0], {target: {value}})

describe("formatGaps", () => {
  it("joins the gaps as in the customer app", () => {
    expect(formatGaps(row.gaps)).toBe("01.03.2026 – 10.03.2026 ; 01.05.2026 – 02.05.2026")
  })
  it("is empty without gaps", () => {
    expect(formatGaps([])).toBe("")
    expect(formatGaps(undefined)).toBe("")
  })
})

describe("gapErrorMessage", () => {
  it.each([
    ["400 Bad Request", "Ungültig: von nach bis oder Überschneidung mit einer anderen Lücke"],
    ["404", "Lücke nicht gefunden – bitte neu laden"],
    ["501", "Speichern fehlgeschlagen: 501"],
    ["500 Internal Server Error", "Speichern fehlgeschlagen: 500 Internal Server Error"],
  ])("%s", (status, text) => expect(gapErrorMessage(new Error(status))).toBe(text))
})

describe("GapDialog", () => {
  it("shows the title, the hint and the gaps", () => {
    dialog()
    expect(screen.getByText("Versorgungslücken – AT0001")).toBeInTheDocument()
    expect(screen.getByText("Nur korrigieren, wenn das Abmelde- oder Aktivierungsdatum beim Netzbetreiber nachweislich anders ist.")).toBeInTheDocument()
    expect(screen.getAllByLabelText("von")[0]).toHaveValue("01.03.2026")
    expect(screen.getAllByLabelText("bis")[1]).toHaveValue("02.05.2026")
  })

  it("keeps Speichern disabled until the gap is changed, and while von is after bis", async () => {
    dialog()
    expect(firstRow()).toBeDisabled()
    setFrom("11.03.2026")
    await waitFor(() => expect(screen.getAllByLabelText("von")[0]).toHaveValue("11.03.2026"))
    expect(firstRow()).toBeDisabled()
    setFrom("02.03.2026")
    await waitFor(() => expect(firstRow()).toBeEnabled())
  })

  it("sends the existing from and the new values to change a gap", async () => {
    const onChange = vi.fn(() => Promise.resolve())
    dialog({onChange})
    setFrom("02.03.2026")
    await waitFor(() => expect(firstRow()).toBeEnabled())
    userEvent.click(firstRow())
    await waitFor(() => expect(onChange).toHaveBeenCalledWith("2026-03-01", "2026-03-02", "2026-03-10"))
  })

  it("deletes only after the confirmation", async () => {
    const onDelete = vi.fn(() => Promise.resolve())
    dialog({onDelete})
    userEvent.click(screen.getAllByRole("button", {name: "Löschen"})[1])
    expect(onDelete).not.toHaveBeenCalled()
    const confirm = await screen.findByText(/wirklich löschen\? Werte in diesem Zeitraum zählen danach wieder normal bzw\. als L0\./)
    expect(confirm).toHaveTextContent("Lücke 01.05.2026 – 02.05.2026 wirklich löschen?")
    userEvent.click(within(screen.getByRole("dialog", {name: "Lücke löschen"})).getByRole("button", {name: "Löschen"}))
    await waitFor(() => expect(onDelete).toHaveBeenCalledWith("2026-05-01"))
  })

  it("shows the readable message of a refused change", async () => {
    dialog({onDelete: () => Promise.reject(new Error("404 Not Found"))})
    userEvent.click(screen.getAllByRole("button", {name: "Löschen"})[0])
    userEvent.click(within(await screen.findByRole("dialog", {name: "Lücke löschen"})).getByRole("button", {name: "Löschen"}))
    expect(await screen.findByRole("alert")).toHaveTextContent("Lücke nicht gefunden – bitte neu laden")
  })

  it("shows the message for an invalid change", async () => {
    dialog({onChange: () => Promise.reject(new Error("400 Bad Request"))})
    setFrom("02.03.2026")
    await waitFor(() => expect(firstRow()).toBeEnabled())
    userEvent.click(firstRow())
    expect(await screen.findByRole("alert")).toHaveTextContent("Ungültig: von nach bis oder Überschneidung mit einer anderen Lücke")
  })
})

describe("column Lücken", () => {
  it("shows the gaps of a metering point, – without", async () => {
    context.value = {
      selectedParticipant: {firstName: "A", lastName: "B"},
      selectedMeters: [row, {...row, meteringPoint: "AT0002", gaps: []}, {...row, meteringPoint: "AT0003", gaps: undefined}],
      updateMeter: vi.fn(),
    }
    render(<LocalizationProvider dateAdapter={AdapterMoment}><EegParticipantMeterComponent/></LocalizationProvider>)
    expect(await screen.findByText("01.03.2026 – 10.03.2026 ; 01.05.2026 – 02.05.2026")).toBeInTheDocument()
    expect(screen.getAllByText("–").length).toBe(2)
  })

  it("sends the delete of a gap as SUPPLYGAP with the existing from only, and takes the answer over", async () => {
    const answer = {...row, gaps: [row.gaps![0]]}
    const send = vi.fn().mockResolvedValue(answer)
    Api.portalService = {changeProcessState: send} as any
    context.value = {selectedParticipant: {}, selectedMeters: [row], updateMeter: vi.fn()}
    render(<LocalizationProvider dateAdapter={AdapterMoment}><EegParticipantMeterComponent/></LocalizationProvider>)
    userEvent.click(await screen.findByRole("button", {name: "Lücken bearbeiten"}))
    userEvent.click((await screen.findAllByRole("button", {name: "Löschen"}))[1])
    userEvent.click(within(await screen.findByRole("dialog", {name: "Lücke löschen"})).getByRole("button", {name: "Löschen"}))
    await waitFor(() => expect(send).toHaveBeenCalledWith("SUPPLYGAP",
      {tenant: "TE100002", participantId: "p1", meteringPoint: "AT0001", value: {gapFrom: "2026-05-01"}}))
    await waitFor(() => expect(context.value.updateMeter).toHaveBeenCalledWith(answer))
  })
})
