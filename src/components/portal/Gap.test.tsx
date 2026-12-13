import React from "react";
import {act, render, screen, waitFor, within, fireEvent} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {LocalizationProvider} from "@mui/x-date-pickers";
import {AdapterMoment} from "@mui/x-date-pickers/AdapterMoment";
import {GapDialog, formatGaps, gapErrorMessage} from "./editor/Gap.editor";
import {APIError} from "../../services/api-error";
import EegParticipantMeterComponent from "./EegParticipantMeter.component";
import {stubPortalService} from "../../testUtils";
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
    expect(formatGaps(row.gaps)).toBe("01.03.2026 – 10.03.2026, 01.05.2026 – 02.05.2026")
  })
  it("is empty without gaps", () => {
    expect(formatGaps([])).toBe("")
    expect(formatGaps(undefined)).toBe("")
  })
})

describe("gapErrorMessage", () => {
  it.each([
    ["400 Bad Request", "Ungültige Eingabe – bitte Zeitraum prüfen"],
    ["404", "Lücke nicht gefunden – bitte neu laden"],
    ["501", "Diese Änderung kennt das Backend nicht – bitte Backend aktualisieren"],
    ["500 Internal Server Error", "Speichern fehlgeschlagen: 500 Internal Server Error"],
  ])("%s", (status, text) => expect(gapErrorMessage(new Error(status))).toBe(text))

  it.each([
    ["404", "Lücke nicht gefunden – bitte neu laden"],
    ["501", "Diese Änderung kennt das Backend nicht – bitte Backend aktualisieren"],
    ["400 Bad Request", "Löschen fehlgeschlagen: 400 Bad Request"],
    ["500 Internal Server Error", "Löschen fehlgeschlagen: 500 Internal Server Error"],
  ])("delete: %s", (status, text) => expect(gapErrorMessage(new Error(status), "delete")).toBe(text))
})

describe("gapErrorMessage with the backend's text", () => {
  it("shows the text of a 400", () => {
    expect(gapErrorMessage(new APIError(400, 400, "400 Bad Request", "Überschneidung mit einer anderen Lücke")))
      .toBe("Überschneidung mit einer anderen Lücke")
  })
  it("shows the text of a 404 instead of the fixed one", () => {
    expect(gapErrorMessage(new APIError(404, 404, "404", "Lücke nicht gefunden – bitte neu laden")))
      .toBe("Lücke nicht gefunden – bitte neu laden")
  })
  it("prefixes it when deleting", () => {
    expect(gapErrorMessage(new APIError(400, 400, "400", "Die Lücke reicht in einen aktiven Zeitraum"), "delete"))
      .toBe("Löschen fehlgeschlagen: Die Lücke reicht in einen aktiven Zeitraum")
  })
  it("ignores the text of other statuses (older backend, proxies)", () => {
    expect(gapErrorMessage(new APIError(501, 501, "501", "Cound not handle the update request")))
      .toBe("Diese Änderung kennt das Backend nicht – bitte Backend aktualisieren")
    expect(gapErrorMessage(new APIError(500, 500, "500 Internal Server Error", "<html>boom</html>")))
      .toBe("Speichern fehlgeschlagen: 500 Internal Server Error")
  })
  it("shows the same 404 text with and without a message, also when deleting", () => {
    expect(gapErrorMessage(new APIError(404, 404, "404", "Lücke nicht gefunden – bitte neu laden"), "delete"))
      .toBe(gapErrorMessage(new APIError(404, 404, "404"), "delete"))
  })
  it("falls back to the status when the body had no text", () => {
    expect(gapErrorMessage(new APIError(400, 400, "400 Bad Request"))).toBe("Ungültige Eingabe – bitte Zeitraum prüfen")
    expect(gapErrorMessage(new APIError(501, 501, "501"))).toBe("Diese Änderung kennt das Backend nicht – bitte Backend aktualisieren")
    expect(gapErrorMessage(new APIError(500, 500, "500 Internal Server Error"))).toBe("Speichern fehlgeschlagen: 500 Internal Server Error")
  })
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
    await waitFor(() => expect(firstRow()).toBeEnabled())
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
    await waitFor(() => expect(screen.getAllByRole("button", {name: "Löschen"})[0]).toBeEnabled())
  })

  it("shows the readable message of a refused change", async () => {
    dialog({onDelete: () => Promise.reject(new Error("404 Not Found"))})
    userEvent.click(screen.getAllByRole("button", {name: "Löschen"})[0])
    userEvent.click(within(await screen.findByRole("dialog", {name: "Lücke löschen"})).getByRole("button", {name: "Löschen"}))
    expect(await screen.findByRole("alert")).toHaveTextContent("Lücke nicht gefunden – bitte neu laden")
  })

  it("names a failed delete as such", async () => {
    dialog({onDelete: () => Promise.reject(new Error("500 Internal Server Error"))})
    userEvent.click(screen.getAllByRole("button", {name: "Löschen"})[0])
    userEvent.click(within(await screen.findByRole("dialog", {name: "Lücke löschen"})).getByRole("button", {name: "Löschen"}))
    expect(await screen.findByRole("alert")).toHaveTextContent("Löschen fehlgeschlagen: 500 Internal Server Error")
  })

  it("starts a new opening without the error of the last one, and ignores the result of a request for a closed one", async () => {
    let fail: (e: Error) => void = () => {}
    const first = new Promise<void>((_, reject) => { fail = reject })
    const other = {...row, meteringPoint: "AT0002"} as Metering
    const props = {onClose: () => {}, onChange: () => Promise.resolve(), onDelete: () => first}
    const ui = (r?: Metering) => <LocalizationProvider dateAdapter={AdapterMoment}><GapDialog row={r} {...props}/></LocalizationProvider>
    const {rerender} = render(ui(row))
    userEvent.click(screen.getAllByRole("button", {name: "Löschen"})[0])
    userEvent.click(within(await screen.findByRole("dialog", {name: "Lücke löschen"})).getByRole("button", {name: "Löschen"}))
    await waitFor(() => expect(screen.getAllByRole("button", {name: "Löschen"})[0]).toBeDisabled())

    // closed while the request is pending, another metering point opened: its dialog starts clean ...
    rerender(ui(undefined))
    rerender(ui(other))
    expect(await screen.findByText("Versorgungslücken – AT0002")).toBeInTheDocument()
    expect(screen.getAllByRole("button", {name: "Löschen"})[0]).toBeEnabled()
    // ... and the late failure of the first request does not land in it
    await act(async () => {
      fail(new Error("404 Not Found"))
      await first.catch(() => {})
    })
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(screen.getAllByRole("button", {name: "Löschen"})[0]).toBeEnabled()
  })

  it("keeps title and gaps while the dialog fades out", async () => {
    const {rerender} = dialog()
    rerender(<LocalizationProvider dateAdapter={AdapterMoment}>
      <GapDialog row={undefined} onClose={() => {}} onChange={() => Promise.resolve()} onDelete={() => Promise.resolve()}/>
    </LocalizationProvider>)
    expect(screen.getByText("Versorgungslücken – AT0001")).toBeInTheDocument()
    expect(screen.queryByText("Keine Lücken")).not.toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText("Versorgungslücken – AT0001")).not.toBeInTheDocument())
  })

  it("keeps the range in the confirmation while it fades out", async () => {
    dialog()
    userEvent.click(screen.getAllByRole("button", {name: "Löschen"})[1])
    const confirm = within(await screen.findByRole("dialog", {name: "Lücke löschen"}))
    userEvent.click(confirm.getByRole("button", {name: "Abbrechen"}))
    expect(screen.getByText(/Lücke 01\.05\.2026 – 02\.05\.2026 wirklich löschen/)).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText(/wirklich löschen/)).not.toBeInTheDocument())
  })

  it("shows the message for an invalid change", async () => {
    dialog({onChange: () => Promise.reject(new Error("400 Bad Request"))})
    setFrom("02.03.2026")
    await waitFor(() => expect(firstRow()).toBeEnabled())
    userEvent.click(firstRow())
    expect(await screen.findByRole("alert")).toHaveTextContent("Ungültige Eingabe – bitte Zeitraum prüfen")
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
    expect(await screen.findByText("01.03.2026 – 10.03.2026, 01.05.2026 – 02.05.2026")).toBeInTheDocument()
    expect(screen.getAllByText("–").length).toBe(2)
  })

  it("sends the delete of a gap as SUPPLYGAP with the existing from only, and takes the answer over", async () => {
    const answer = {...row, gaps: [row.gaps![0]]}
    const send = vi.fn().mockResolvedValue(answer)
    stubPortalService({changeProcessState: send})
    context.value = {selectedParticipant: {}, selectedMeters: [row], updateMeter: vi.fn()}
    render(<LocalizationProvider dateAdapter={AdapterMoment}><EegParticipantMeterComponent/></LocalizationProvider>)
    userEvent.click(await screen.findByRole("button", {name: "Lücken bearbeiten"}))
    userEvent.click((await screen.findAllByRole("button", {name: "Löschen"}))[1])
    userEvent.click(within(await screen.findByRole("dialog", {name: "Lücke löschen"})).getByRole("button", {name: "Löschen"}))
    await waitFor(() => expect(send).toHaveBeenCalledWith("SUPPLYGAP",
      {tenant: "TE100002", participantId: "p1", meteringPoint: "AT0001", value: {gapFrom: "2026-05-01"}}))
    await waitFor(() => expect(context.value.updateMeter).toHaveBeenCalledWith(answer))
    await waitFor(() => expect(screen.getAllByRole("button", {name: "Löschen"})[0]).toBeEnabled())
  })
})
