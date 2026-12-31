// The optional "end month" control: a month select and a year select. Pure functions.

/** With no month the year is empty and locked; choosing a month unlocks it. */
export const yearControl = (month, year) =>
  month ? { disabled: false, value: year } : { disabled: true, value: "" };

/** "YYYY-MM", or null for no end month. A month without a year is not accepted. */
export function optionalMonth(month, year) {
  if (!month) return null;
  if (!year) throw new Error("اختر سنة النهاية.");
  return `${year}-${month}`;
}
