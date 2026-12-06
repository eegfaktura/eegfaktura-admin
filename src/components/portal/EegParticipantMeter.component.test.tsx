import {meterUpdate} from "./EegParticipantMeter.component";
import {Metering} from "../../model/eeg.model";

// What the dialogs of the metering points send: the change of that metering point, the dates as epoch ms strings.

const stored = Date.UTC(2026, 0, 15)
const row = {tenant: "TE100002", participantId: "p1", meteringPoint: "AT0001", processState: "INIT", activeSince: stored} as Metering
const target = {tenant: "TE100002", participantId: "p1", meteringPoint: "AT0001"}

describe("meterUpdate", () => {
  it("sends only the process state when it has no date", () => {
    expect(meterUpdate(row, "processState", {...row, processState: "PENDING"}))
      .toEqual({...target, value: {processState: "PENDING"}})
  })

  it("sends the date of the active process state, an untouched one as it came", () => {
    expect(meterUpdate(row, "processState", {...row, processState: "ACTIVE"}))
      .toEqual({...target, value: {processState: "ACTIVE", activeSince: String(stored)}})
  })

  it("sends a day picked for the inactive process state as noon UTC of that day", () => {
    const picked = new Date(2026, 2, 20).getTime()
    expect(meterUpdate(row, "processState", {...row, processState: "INACTIVE", inactiveSince: picked}))
      .toEqual({...target, value: {processState: "INACTIVE", inactiveSince: String(Date.UTC(2026, 2, 20, 12))}})
  })

  it("sends only the date that is changed", () => {
    const picked = new Date(2026, 2, 20).getTime()
    expect(meterUpdate(row, "activeSince", {...row, activeSince: picked}))
      .toEqual({...target, value: {activeSince: String(Date.UTC(2026, 2, 20, 12))}})
  })
})
