import { test } from "node:test";
import assert from "node:assert/strict";
import { totalCollected, collectionsByYear } from "../js/totals.js";

const pay = (date, amount, personId = "p1") => ({ date, amount, personId });
const flat = (years) => years.flatMap((y) => y.months.map((m) => [m.month, m.total]));

test("no payments", () => {
  assert.equal(totalCollected([]), 0);
  assert.deepEqual(collectionsByYear([], "2026-05"), []);
});

test("a payment counts in full in the month it was paid", () => {
  const years = collectionsByYear([pay("2026-01-10", 20000)], "2026-04");
  assert.deepEqual(flat(years), [["2026-04", 0], ["2026-03", 0], ["2026-02", 0], ["2026-01", 20000]]);
});

test("months and years are newest first, with a total for each year", () => {
  const payments = [pay("2025-11-30", 5000), pay("2026-02-01", 7000), pay("2025-12-31", 100), pay("2026-02-28", 50, "p2")];
  const years = collectionsByYear(payments, "2026-02");
  assert.deepEqual(years.map((y) => [y.year, y.total]), [["2026", 7050], ["2025", 5100]]);
  assert.deepEqual(flat(years), [["2026-02", 7050], ["2026-01", 0], ["2025-12", 100], ["2025-11", 5000]]);
  assert.equal(totalCollected(payments), 12150);
});

test("each month lists its payments, newest first", () => {
  const [year] = collectionsByYear([pay("2026-03-01", 1), pay("2026-03-20", 2)], "2026-03");
  assert.deepEqual(year.months[0].payments.map((p) => p.date), ["2026-03-20", "2026-03-01"]);
});

test("a payment dated after the current month is still shown", () => {
  const years = collectionsByYear([pay("2027-02-01", 500)], "2026-12");
  assert.deepEqual(flat(years), [["2027-02", 500]]);
});

test("editing or deleting a payment changes the totals", () => {
  const payments = [pay("2026-01-05", 5000), pay("2026-02-05", 6000)];
  const moved = [{ ...payments[0], date: "2026-02-01", amount: 1000 }, payments[1]];
  assert.deepEqual(flat(collectionsByYear(moved, "2026-02")), [["2026-02", 7000]]);
  assert.equal(totalCollected(payments.slice(1)), 6000);
});
