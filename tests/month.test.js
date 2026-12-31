import { test } from "node:test";
import assert from "node:assert/strict";
import { yearControl, optionalMonth } from "../js/month.js";

test("no end month: the year is empty and disabled", () => {
  assert.deepEqual(yearControl("", ""), { disabled: true, value: "" });
});

test("choosing a month enables the year without picking one", () => {
  assert.deepEqual(yearControl("03", ""), { disabled: false, value: "" });
});

test("going back to no month clears the year", () => {
  assert.deepEqual(yearControl("", "2027"), { disabled: true, value: "" });
});

test("an existing end month is kept", () => {
  assert.deepEqual(yearControl("05", "2027"), { disabled: false, value: "2027" });
  assert.equal(optionalMonth("05", "2027"), "2027-05");
});

test("saving: none means null, a month needs a year", () => {
  assert.equal(optionalMonth("", ""), null);
  assert.equal(optionalMonth("", "2027"), null);
  assert.throws(() => optionalMonth("05", ""), /سنة النهاية/);
});
