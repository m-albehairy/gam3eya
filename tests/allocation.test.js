import { test } from "node:test";
import assert from "node:assert/strict";
import {
  addMonths, monthDiff, feeFor, setFee, allocate, monthStatus, previewPayment,
} from "../js/allocation.js";

const FEE50 = [{ fromMonth: "2000-01", amount: 5000 }];
const person = (startMonth, endMonth = null) => ({ startMonth, endMonth });
const egp = (...list) => list.map((n) => ({ amount: n * 100 }));
const run = (p, payments, now = "2026-01", fees = FEE50) => allocate(p, payments, fees, now);
const paidList = (a) => a.months.map((m) => [m.month, m.paid / 100, m.remaining / 100]);

test("month arithmetic crosses years", () => {
  assert.equal(addMonths("2026-12", 1), "2027-01");
  assert.equal(addMonths("2026-01", -1), "2025-12");
  assert.equal(addMonths("2026-05", 24), "2028-05");
  assert.equal(monthDiff("2025-11", "2026-02"), 3);
});

test("200 covers exactly 4 months", () => {
  const a = run(person("2026-01"), egp(200));
  assert.deepEqual(paidList(a), [
    ["2026-01", 50, 0], ["2026-02", 50, 0], ["2026-03", 50, 0], ["2026-04", 50, 0],
  ]);
  assert.equal(a.coveredThrough, "2026-04");
  assert.equal(a.overdue, 0);
  assert.equal(a.prepaid, 15000);
  assert.equal(a.credit, 0);
});

test("190 covers 3 months and leaves 10 on the 4th", () => {
  const a = run(person("2026-01"), egp(190));
  assert.equal(a.coveredThrough, "2026-03");
  assert.deepEqual(paidList(a)[3], ["2026-04", 40, 10]);
});

test("190 then 60 completes the 4th month and covers the 5th", () => {
  const a = run(person("2026-01"), egp(190, 60));
  assert.equal(a.coveredThrough, "2026-05");
  assert.equal(a.months.length, 5);
  assert.ok(a.months.every((m) => m.remaining === 0));
});

test("several small payments add up, including piastres", () => {
  const a = run(person("2026-01"), [...egp(10, 15, 5, 20), { amount: 1 }], "2026-02");
  assert.equal(a.coveredThrough, "2026-01");
  assert.equal(a.months[1].paid, 1);
  assert.equal(a.overdue, 4999);
});

test("a fee change applies from its month and leaves earlier months alone", () => {
  const fees = setFee(FEE50, "2026-03", 7000);
  assert.equal(feeFor(fees, "2026-02"), 5000);
  assert.equal(feeFor(fees, "2026-03"), 7000);
  const a = run(person("2026-01"), egp(200), "2026-04", fees);
  assert.deepEqual(paidList(a), [
    ["2026-01", 50, 0], ["2026-02", 50, 0], ["2026-03", 70, 0], ["2026-04", 30, 40],
  ]);
  assert.equal(a.overdue, 4000);
});

test("setFee replaces the same month, keeps order and does not mutate", () => {
  let fees = setFee(FEE50, "2027-01", 8000);
  fees = setFee(fees, "2026-06", 6000);
  fees = setFee(fees, "2027-01", 9000);
  assert.deepEqual(fees, [
    { fromMonth: "2000-01", amount: 5000 },
    { fromMonth: "2026-06", amount: 6000 },
    { fromMonth: "2027-01", amount: 9000 },
  ]);
  assert.equal(FEE50.length, 1);
});

test("deleting a payment recalculates everything", () => {
  const all = egp(190, 60);
  assert.equal(run(person("2026-01"), all, "2026-05").overdue, 0);
  const a = run(person("2026-01"), all.slice(1), "2026-05");
  assert.equal(a.coveredThrough, "2026-01");
  assert.equal(a.overdue, 19000);
});

test("money left after the end month is credit", () => {
  const p = person("2026-01", "2026-03");
  const a = run(p, egp(200), "2026-06");
  assert.equal(a.months.length, 3);
  assert.equal(a.credit, 5000);
  assert.equal(a.overdue, 0);
  assert.equal(monthStatus(p, a, FEE50, "2026-04", "2026-06").status, "outside");
});

test("nothing is owed after the end month", () => {
  assert.equal(run(person("2026-01", "2026-03"), [], "2026-12").overdue, 15000);
});

test("allocation rolls over the year", () => {
  const a = run(person("2025-11"), egp(190), "2026-02");
  assert.deepEqual(paidList(a), [
    ["2025-11", 50, 0], ["2025-12", 50, 0], ["2026-01", 50, 0], ["2026-02", 40, 10],
  ]);
  assert.equal(a.coveredThrough, "2026-01");
});

test("statuses: paid, partial, due, future, outside", () => {
  const p = person("2026-01");
  const a = run(p, egp(70), "2026-03");
  const s = (m) => monthStatus(p, a, FEE50, m, "2026-03").status;
  assert.equal(s("2025-12"), "outside");
  assert.equal(s("2026-01"), "paid");
  assert.equal(s("2026-02"), "partial");
  assert.equal(s("2026-03"), "due");
  assert.equal(s("2026-04"), "future");
});

test("a person who starts in the future owes nothing yet", () => {
  const a = run(person("2026-05"), [], "2026-01");
  assert.equal(a.overdue, 0);
  assert.equal(a.coveredThrough, null);
  assert.deepEqual(a.months, []);
});

test("preview shows only what the new payment changes", () => {
  const r = previewPayment(person("2026-01"), 19000, 6000, FEE50);
  assert.deepEqual(r.months, [
    { month: "2026-04", fee: 5000, added: 1000, paid: 5000, remaining: 0 },
    { month: "2026-05", fee: 5000, added: 5000, paid: 5000, remaining: 0 },
  ]);
  assert.equal(r.credit, 0);
});

test("preview reports the part that becomes credit", () => {
  const r = previewPayment(person("2026-01", "2026-02"), 7500, 5000, FEE50);
  assert.deepEqual(r.months.map((m) => [m.month, m.added]), [["2026-02", 2500]]);
  assert.equal(r.credit, 2500);
});

test("a tiny fee with a huge payment stays bounded and loses no money", () => {
  const a = run(person("2026-01"), [{ amount: 100000000 }], "2026-01", [{ fromMonth: "2000-01", amount: 1 }]);
  assert.ok(a.months.length <= 1200);
  assert.equal(a.months.reduce((s, m) => s + m.paid, 0) + a.credit, 100000000);
});
