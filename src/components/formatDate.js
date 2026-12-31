/** Turns a date such as "2027-06-30" into "June 30, 2027". */
export function formatDate(date) {
  // Adding a time makes the browser use the local time zone, so the day doesn't shift.
  return new Date(`${date}T00:00`).toLocaleDateString("en-US", { dateStyle: "long" });
}
