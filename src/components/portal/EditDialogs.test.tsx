import React from "react";
import {act, render, screen, waitFor} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {MeterEditDialog, openMeterDialog} from "./editor/Meter.editor";
import {openParticipantDialog, ParticipantCellEditDialog} from "./editor/Participant.editor";
import {EegParticipant, Metering} from "../../model/eeg.model";
import {CellEditElement} from "./editor/CellEdit.element";
import {GridRenderCellParams} from "@mui/x-data-grid";
import {LocalizationProvider} from "@mui/x-date-pickers";
import {AdapterMoment} from "@mui/x-date-pickers/AdapterMoment";
import {deferred} from "../../testUtils";

// A failed master-data save must stay visible (admin 261005-ca1): the edit dialogs close
// only after the save went through and show the error otherwise.

// The dialog stores are module singletons: setupTests.ts resets them, so every test starts with closed dialogs.
afterEach(() => vi.useRealTimers())

describe("MeterEditDialog", () => {
  const row = {meteringPoint: "AT0001", processState: "INIT"} as Metering

  it("closes only after the save went through", async () => {
    vi.useFakeTimers()
    const save = deferred()
    render(<MeterEditDialog/>)
    act(() => openMeterDialog(row, "processState", () => save.promise))

    userEvent.click(screen.getByRole("button", {name: "Speichern"}))
    // past the dialog's exit transition: a closed dialog would be gone by now
    await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
    expect(screen.getByText("Prozessstatus ändern")).toBeInTheDocument()

    await act(async () => { save.resolve(); await vi.advanceTimersByTimeAsync(1000) })
    // the dialog fades out with its title (the exit starts with the render after the close), then it is gone
    expect(screen.getByText("Prozessstatus ändern")).toBeInTheDocument()
    await act(async () => { await vi.advanceTimersByTimeAsync(1000) })
    expect(screen.queryByText("Prozessstatus ändern")).not.toBeInTheDocument()
  })

  it("sends one save at a time and ignores the result of a save for a row closed meanwhile", async () => {
    vi.useFakeTimers()
    const first = deferred()
    const calls: string[] = []
    render(<LocalizationProvider dateAdapter={AdapterMoment}><MeterEditDialog/></LocalizationProvider>)
    act(() => openMeterDialog(row, "processState", () => { calls.push("1"); return first.promise }))

    await act(async () => {
      userEvent.click(screen.getByRole("button", {name: "Speichern"}))
      userEvent.click(screen.getByRole("button", {name: "Speichern"}))
    })
    expect(calls).toEqual(["1"])

    // cancelled while pending, another row opened (for a date, so the title tells the rows apart): the first save's
    // result must not close it
    act(() => openMeterDialog({...row, meteringPoint: "AT0002", activeSince: Date.UTC(2026, 0, 15)}, "activeSince", () => Promise.resolve()))
    expect(screen.getByText("Aktiv seit ändern")).toBeInTheDocument()
    await act(async () => { first.resolve(); await vi.advanceTimersByTimeAsync(1000) })
    expect(screen.getByText("Aktiv seit ändern")).toBeInTheDocument()
  })

  it("stays open and shows the error when the save fails", async () => {
    render(<MeterEditDialog/>)
    act(() => openMeterDialog(row, "processState", () => Promise.reject(new Error("400"))))

    userEvent.click(screen.getByRole("button", {name: "Speichern"}))

    expect(await screen.findByRole("alert")).toHaveTextContent("Speichern fehlgeschlagen: 400")
    expect(screen.getByText("Prozessstatus ändern")).toBeInTheDocument()
  })

  it("does not show the previous error when it is opened again", async () => {
    render(<MeterEditDialog/>)
    act(() => openMeterDialog(row, "processState", () => Promise.reject(new Error("400"))))
    userEvent.click(screen.getByRole("button", {name: "Speichern"}))
    await screen.findByRole("alert")

    act(() => openMeterDialog(row, "processState", () => Promise.resolve()))
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("does not keep an edit that was cancelled", async () => {
    render(<MeterEditDialog/>)
    act(() => openMeterDialog(row, "processState", () => Promise.resolve()))
    userEvent.click(screen.getByLabelText("Warte auf Zustimmung"))
    expect(screen.getByLabelText("Warte auf Zustimmung")).toBeChecked()

    userEvent.click(screen.getByRole("button", {name: "Abbrechen"}))
    act(() => openMeterDialog(row, "processState", () => Promise.resolve()))

    await waitFor(() => expect(screen.getByLabelText("Registrierung noch nicht gestartet")).toBeChecked())
    expect(screen.getByLabelText("Warte auf Zustimmung")).not.toBeChecked()
  })

  it("keeps its title and content while it fades out after Abbrechen", async () => {
    render(<MeterEditDialog/>)
    act(() => openMeterDialog(row, "processState", () => Promise.resolve()))

    userEvent.click(screen.getByRole("button", {name: "Abbrechen"}))
    expect(screen.getByText("Prozessstatus ändern")).toBeInTheDocument()
    expect(screen.getByLabelText("Warte auf Zustimmung")).toBeInTheDocument()

    await waitFor(() => expect(screen.queryByText("Prozessstatus ändern")).not.toBeInTheDocument())
  })

  it("names the dialog after the date it changes", () => {
    render(<LocalizationProvider dateAdapter={AdapterMoment}><MeterEditDialog/></LocalizationProvider>)
    act(() => openMeterDialog({...row, activeSince: Date.UTC(2026, 0, 15)}, "activeSince", () => Promise.resolve()))

    expect(screen.getByText("Aktiv seit ändern")).toBeInTheDocument()
  })
})

describe("ParticipantCellEditDialog", () => {
  const row = {id: "p1", tenant: "TE100002", firstName: "Anna", lastName: "Ott", businessRole: "EEG_PRIVATE"} as EegParticipant

  it("stays open and shows the error when the save fails", async () => {
    const onUpdate = vi.fn().mockRejectedValue(new Error("400"))
    render(<ParticipantCellEditDialog/>)
    act(() => openParticipantDialog(row, onUpdate))

    userEvent.type(screen.getByLabelText("Nachname"), "x")
    userEvent.click(screen.getByRole("button", {name: "Speichern"}))

    expect(await screen.findByRole("alert")).toHaveTextContent("Speichern fehlgeschlagen: 400")
    expect(onUpdate).toHaveBeenCalledTimes(1)
    expect(screen.getByText("Mitglied bearbeiten")).toBeInTheDocument()
  })

  it("names the radio group of the member type", () => {
    render(<ParticipantCellEditDialog/>)
    act(() => openParticipantDialog(row, () => Promise.resolve()))

    expect(screen.getByRole("radiogroup", {name: "Mitgliedsart"})).toBeInTheDocument()
  })

  it("closes when the save went through", async () => {
    render(<ParticipantCellEditDialog/>)
    act(() => openParticipantDialog(row, () => Promise.resolve()))

    userEvent.type(screen.getByLabelText("Nachname"), "x")
    userEvent.click(screen.getByRole("button", {name: "Speichern"}))

    await waitFor(() => expect(screen.queryByText("Mitglied bearbeiten")).not.toBeInTheDocument())
  })
})

describe("CellEditElement", () => {
  it("names its edit button after the column", () => {
    const onStartEdit = vi.fn()
    const params = {colDef: {headerName: "Aktiv"}, field: "activeSince", formattedValue: "15.01.2026", row: {meteringPoint: "AT0001"}}
    render(<CellEditElement params={params as unknown as GridRenderCellParams} onStartEdit={onStartEdit}/>)

    userEvent.click(screen.getByRole("button", {name: "Aktiv bearbeiten"}))
    expect(onStartEdit).toHaveBeenCalledWith({meteringPoint: "AT0001"})
  })
})
