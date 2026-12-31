// Cash received, grouped by the month of each payment's date (not the months it covers).
// Pure functions: nothing here is stored, totals are always worked out from the payments.
import { addMonths, sumAmounts } from "./allocation.js";

export const totalCollected = (payments) => sumAmounts(payments);

/**
 * Years newest first: { year, total, months: [{ month, total, payments }] }.
 * Every month from the first payment to the current month is listed, including empty ones.
 */
export function collectionsByYear(payments, currentMonth) {
  if (payments.length === 0) return [];
  const byMonth = new Map();
  for (const payment of payments) {
    const month = payment.date.slice(0, 7);
    if (!byMonth.has(month)) byMonth.set(month, []);
    byMonth.get(month).push(payment);
  }
  const used = [...byMonth.keys()].sort();
  const first = used[0];
  const last = used.at(-1) > currentMonth ? used.at(-1) : currentMonth;

  const years = [];
  for (let month = last; month >= first; month = addMonths(month, -1)) {
    const list = (byMonth.get(month) ?? []).sort((a, b) => b.date.localeCompare(a.date));
    const year = month.slice(0, 4);
    if (years.at(-1)?.year !== year) years.push({ year, total: 0, months: [] });
    const entry = { month, total: sumAmounts(list), payments: list };
    years.at(-1).months.push(entry);
    years.at(-1).total += entry.total;
  }
  return years;
}
