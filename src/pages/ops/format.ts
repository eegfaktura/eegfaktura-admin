// Numbers and dates as the ops pages show them.

// "1.234": grouped as in Austria.
export const num = (n: number) => n.toLocaleString("de-AT");

// Today as ISO date in the browser's time zone (the date input's max, the date in file names).
export const todayIso = (now = new Date()) =>
  `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
