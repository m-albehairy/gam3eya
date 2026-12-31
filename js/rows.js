// What the list view says about a person, and how people are ordered. Pure functions
// built on the figures allocate() already works out.
import { monthStatus } from "./allocation.js";

/** { kind: "behind" | "partial" | "paid" | "ahead" | "upcoming", amount in piastres } */
export function rowStatus(person, allocation, feeHistory, currentMonth) {
  const month = monthStatus(person, allocation, feeHistory, currentMonth, currentMonth);
  if (allocation.overdue > 0) {
    // Only this month is short, and only partly.
    const partial = month.status === "partial" && allocation.overdue === month.remaining;
    return { kind: partial ? "partial" : "behind", amount: allocation.overdue };
  }
  const ahead = allocation.prepaid + allocation.credit;
  if (ahead > 0) return { kind: "ahead", amount: ahead };
  return { kind: person.startMonth > currentMonth ? "upcoming" : "paid", amount: 0 };
}

const byName = (a, b) => a.person.name.localeCompare(b.person.name, "ar");

const ORDERS = {
  overdue: (a, b) => b.allocation.overdue - a.allocation.overdue || byName(a, b),
  name: byName,
  // "" sorts before any month, so people with nothing covered come first.
  coverage: (a, b) => (a.allocation.coveredThrough ?? "").localeCompare(b.allocation.coveredThrough ?? "") || byName(a, b),
};

export const SORTS = [["overdue", "الأكثر تأخيرًا"], ["name", "أبجدي"], ["coverage", "التغطية"]];

/** A new array of { person, allocation } in the chosen order. */
export const sortRows = (rows, sort) => [...rows].sort(ORDERS[sort] ?? ORDERS.overdue);
