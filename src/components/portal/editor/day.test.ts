import {renderHook} from "@testing-library/react";
import {useForm} from "react-hook-form";
import {dayToEpochMs, formatDay, rejectInvalidDate} from "./day";

// The backend (adminService.go) takes epoch ms and keeps the calendar day of that moment in Europe/Berlin
// (image ENV TZ), the admin may work in any other zone (admin 261005-ca3).
const dayInBackendZone = (epochMs: string) =>
  new Intl.DateTimeFormat("en-CA", {timeZone: "Europe/Berlin"}).format(new Date(Number(epochMs)))

const originalTz = process.env.TZ

describe.each(["Europe/Vienna", "Asia/Tokyo", "Pacific/Auckland", "America/New_York", "Pacific/Honolulu"])("in a browser in %s", (zone) => {
  beforeAll(() => { process.env.TZ = zone })
  afterAll(() => {
    if (originalTz === undefined) delete process.env.TZ
    else process.env.TZ = originalTz
  })

  it.each(["2026-01-15", "2026-03-29", "2026-10-25", "2026-12-31"])("the picked day %s stays that day", (day) => {
    const [y, m, d] = day.split("-").map(Number)
    expect(new Date(y, m - 1, d).getHours()).toBe(0)
    expect(dayInBackendZone(dayToEpochMs(new Date(y, m - 1, d).getTime())!)).toBe(day)
  })

  it("sends a date of the row that was not touched as the admin-backend delivered it", () => {
    const stored = Date.UTC(2026, 0, 15)
    expect(dayToEpochMs(stored, stored)).toBe(String(stored))
    expect(dayInBackendZone(dayToEpochMs(stored, stored)!)).toBe("2026-01-15")
  })
})

describe("dayToEpochMs", () => {
  it("is a number the backend can parse", () => {
    expect(dayToEpochMs(new Date(2026, 0, 15).getTime())).toBe(String(Date.UTC(2026, 0, 15, 12)))
  })

  it.each([[undefined], [null]])("sends nothing for an unset date (%s), not today", (value) => {
    expect(dayToEpochMs(value)).toBeUndefined()
  })
})

// submitAndClose closes the dialog unless the save rejects (the failing save itself: EditDialogs.test.tsx)
describe("rejectInvalidDate", () => {
  it("makes the submit of a form without a valid date reject, without saving", async () => {
    const {result} = renderHook(() => useForm<{activeSince: number | null}>({defaultValues: {activeSince: null}}))
    result.current.register("activeSince", {required: true})
    const save = vi.fn()

    await expect(result.current.handleSubmit(save, rejectInvalidDate)()).rejects.toThrow("Datum fehlt oder ist ungültig")
    expect(save).not.toHaveBeenCalled()
  })
})

// the date cells of the meter grid (admin 261124-mm1)
describe("formatDay", () => {
  it.each([[undefined], [null], [""], [0]])("leaves a cell without a date (%s) empty, not today", (value) => {
    expect(formatDay(value)).toBe("")
  })

  it("shows the day as DD.MM.YYYY", () => {
    expect(formatDay(new Date(2026, 0, 15))).toBe("15.01.2026")
  })

  it("shows a date of the admin-backend (epoch ms, noon UTC) as that day", () => {
    expect(formatDay(Date.UTC(2026, 0, 15, 12))).toBe("15.01.2026")
  })
})
