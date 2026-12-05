import moment from "moment/moment";

// The backend takes epoch ms and keeps the calendar day of that moment in its own zone (Europe/Berlin). Noon UTC is the
// picked day there whatever the browser's zone, local midnight is not (261005-ca3). A date of the row that was not
// touched (value === original) is epoch ms from the admin-backend and goes back as it came; any other value is a day
// picked in the browser's zone. Unset stays unset: moment(undefined) is now.
export const dayToEpochMs = (value: number | undefined | null, original?: number): string | undefined => {
  if (value === undefined || value === null) return undefined
  if (value === original) return value.toString()
  const day = new Date(value)
  return Date.UTC(day.getFullYear(), day.getMonth(), day.getDate(), 12).toString()
}

// The day of a date cell. A meter without the date shows an empty cell; moment(undefined) would be today
// (admin 261124-mm1).
export const formatDay = (value: unknown): string => {
  if (!value) return ""
  const day = moment(value as moment.MomentInput)
  return day.isValid() ? day.format("DD.MM.YYYY") : ""
}

// handleSubmit's second argument: the dialog shows the message and stays open, it would otherwise close as if saved
export const rejectInvalidDate = () => {
  throw new Error("Datum fehlt oder ist ungültig")
}
