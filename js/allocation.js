// Pure allocation logic: no Firebase, no DOM, no clock.
// Money is integer piastres. Months are "YYYY-MM", so plain string comparison sorts them.

export const DEFAULT_FEE_HISTORY = [{ fromMonth: "2000-01", amount: 5000 }];

// Safety limit so a mistyped amount or fee can never freeze the page.
const MAX_MONTHS = 1200;

const toIndex = (month) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1;

export function addMonths(month, count) {
  const index = toIndex(month) + count;
  const year = Math.floor(index / 12);
  return `${String(year).padStart(4, "0")}-${String((index % 12) + 1).padStart(2, "0")}`;
}

export const monthDiff = (from, to) => toIndex(to) - toIndex(from);

export const sumAmounts = (payments) => payments.reduce((sum, p) => sum + p.amount, 0);

/** Fee for a month. Months before the first entry use the first entry. */
export function feeFor(feeHistory, month) {
  let current = null;
  let first = null;
  for (const entry of feeHistory) {
    if (!first || entry.fromMonth < first.fromMonth) first = entry;
    if (entry.fromMonth <= month && (!current || entry.fromMonth > current.fromMonth)) current = entry;
  }
  return (current ?? first).amount;
}

/** New history with the fee set from a month on. Earlier months and later entries are untouched. */
export function setFee(feeHistory, fromMonth, amount) {
  return [...feeHistory.filter((e) => e.fromMonth !== fromMonth), { fromMonth, amount }]
    .sort((a, b) => (a.fromMonth < b.fromMonth ? -1 : 1));
}

/** Fill months in order from the start month. Returns the months that received money, and the rest. */
function fill(person, total, feeHistory) {
  const months = [];
  let left = total;
  let month = person.startMonth;
  while (left > 0 && months.length < MAX_MONTHS && (!person.endMonth || month <= person.endMonth)) {
    const fee = feeFor(feeHistory, month);
    const paid = Math.min(left, fee);
    months.push({ month, fee, paid, remaining: fee - paid });
    left -= paid;
    month = addMonths(month, 1);
  }
  return { months, credit: left };
}

/**
 * Allocate all of a person's payments.
 * months: every month from the start to the current month (or the end month),
 *         plus any future month that already received money.
 * overdue: unpaid part of all months up to and including the current one.
 * prepaid: money already sitting on months after the current one.
 * credit: money left after the end month.
 */
export function allocate(person, payments, feeHistory, currentMonth) {
  const total = sumAmounts(payments);
  const { months, credit } = fill(person, total, feeHistory);

  const lastDue = person.endMonth && person.endMonth < currentMonth ? person.endMonth : currentMonth;
  let month = addMonths(person.startMonth, months.length);
  while (month <= lastDue) {
    const fee = feeFor(feeHistory, month);
    months.push({ month, fee, paid: 0, remaining: fee });
    month = addMonths(month, 1);
  }

  let overdue = 0;
  let prepaid = 0;
  let coveredThrough = null;
  for (const m of months) {
    if (m.month <= currentMonth) overdue += m.remaining;
    else prepaid += m.paid;
    if (m.remaining === 0) coveredThrough = m.month;
  }
  return { total, months, overdue, prepaid, credit, coveredThrough };
}

/** Status of one month: "paid" | "partial" | "due" | "future" | "outside". */
export function monthStatus(person, allocation, feeHistory, month, currentMonth) {
  if (month < person.startMonth || (person.endMonth && month > person.endMonth)) {
    return { month, status: "outside", fee: 0, paid: 0, remaining: 0 };
  }
  const found = allocation.months[monthDiff(person.startMonth, month)];
  const fee = found?.fee ?? feeFor(feeHistory, month);
  const paid = found?.paid ?? 0;
  const remaining = fee - paid;
  let status = "partial";
  if (remaining === 0) status = "paid";
  else if (paid === 0) status = month <= currentMonth ? "due" : "future";
  return { month, status, fee, paid, remaining };
}

/** What a payment adds on top of the person's other payments. */
export function previewPayment(person, otherTotal, amount, feeHistory) {
  const before = fill(person, otherTotal, feeHistory);
  const after = fill(person, otherTotal + amount, feeHistory);
  const months = after.months
    .map((m, i) => ({
      month: m.month,
      fee: m.fee,
      added: m.paid - (before.months[i]?.paid ?? 0),
      paid: m.paid,
      remaining: m.remaining,
    }))
    .filter((m) => m.added > 0);
  return { months, credit: after.credit - before.credit };
}
