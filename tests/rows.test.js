import { test } from "node:test";
import assert from "node:assert/strict";
import { allocate } from "../js/allocation.js";
import { rowStatus, sortRows } from "../js/rows.js";

const FEES = [{ fromMonth: "2000-01", amount: 5000 }];
const NOW = "2026-03";
function row(name, startMonth, egp = [], endMonth = null) {
  const person = { name, startMonth, endMonth };
  const payments = egp.map((n) => ({ amount: n * 100 }));
  return { person, allocation: allocate(person, payments, FEES, NOW) };
}
const status = (r) => rowStatus(r.person, r.allocation, FEES, NOW);

test("behind: shows everything owed, including this month", () => {
  assert.deepEqual(status(row("a", "2026-01")), { kind: "behind", amount: 15000 });
  assert.deepEqual(status(row("a", "2026-01", [70])), { kind: "behind", amount: 8000 });
  assert.deepEqual(status(row("a", "2026-03")), { kind: "behind", amount: 5000 });
});

test("this month partly paid and nothing older owed", () => {
  assert.deepEqual(status(row("a", "2026-01", [130])), { kind: "partial", amount: 2000 });
});

test("paid through this month", () => {
  assert.deepEqual(status(row("a", "2026-01", [150])), { kind: "paid", amount: 0 });
});

test("paid ahead, by several months or part of one", () => {
  assert.deepEqual(status(row("a", "2026-01", [400])), { kind: "ahead", amount: 25000 });
  assert.deepEqual(status(row("a", "2026-01", [170])), { kind: "ahead", amount: 2000 });
});

test("money left after the end month counts as ahead; a finished, settled person is paid", () => {
  assert.deepEqual(status(row("a", "2026-01", [130], "2026-02")), { kind: "ahead", amount: 3000 });
  assert.deepEqual(status(row("a", "2026-01", [100], "2026-02")), { kind: "paid", amount: 0 });
});

test("someone who has not started yet is not shown as paid", () => {
  assert.deepEqual(status(row("a", "2026-05")), { kind: "upcoming", amount: 0 });
  assert.deepEqual(status(row("a", "2026-05", [50])), { kind: "ahead", amount: 5000 });
});

const people = () => [
  row("ياسر", "2026-03", [50]),          // paid, covered through 2026-03
  row("أحمد", "2026-01", [400]),         // ahead, covered through 2026-08
  row("منى", "2026-02"),                 // owes 100, nothing covered
  row("باسم", "2026-01"),                // owes 150, nothing covered
  row("إيمان", "2026-01", [50]),         // owes 100, covered through 2026-01
];
const names = (rows) => rows.map((r) => r.person.name);

test("most overdue: largest amount first, then everyone else alphabetically", () => {
  assert.deepEqual(names(sortRows(people(), "overdue")), ["باسم", "إيمان", "منى", "أحمد", "ياسر"]);
});

test("alphabetical in Arabic order", () => {
  assert.deepEqual(names(sortRows(people(), "name")), ["أحمد", "إيمان", "باسم", "منى", "ياسر"]);
});

test("coverage: nothing covered first, then the earliest month", () => {
  assert.deepEqual(names(sortRows(people(), "coverage")), ["باسم", "منى", "إيمان", "ياسر", "أحمد"]);
});

test("an unknown choice falls back to most overdue, and the input is not reordered", () => {
  const input = people();
  assert.deepEqual(names(sortRows(input, "nonsense")), names(sortRows(input, "overdue")));
  assert.deepEqual(names(input), ["ياسر", "أحمد", "منى", "باسم", "إيمان"]);
});
