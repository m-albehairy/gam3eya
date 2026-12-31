import { test } from "node:test";
import assert from "node:assert/strict";
import { normalizeName, searchPeople } from "../js/search.js";

const people = ["أحمد علي", "إسلام  مصطفى", "آمنة فتحيّة", "عبد الرحمن يحيى"].map((name) => ({ name }));
const find = (query) => searchPeople(people, query).map((p) => p.name);

test("alef forms are the same letter", () => {
  for (const q of ["احمد", "أحمد", "إحمد", "آحمد"]) assert.deepEqual(find(q), ["أحمد علي"]);
  assert.deepEqual(find("امنه"), ["آمنة فتحيّة"]);
});

test("alef maqsura and yaa, taa marbuta and haa", () => {
  assert.deepEqual(find("مصطفي"), ["إسلام  مصطفى"]);
  assert.deepEqual(find("يحيي"), ["عبد الرحمن يحيى"]);
  assert.deepEqual(find("فتحيه"), ["آمنة فتحيّة"]);
});

test("diacritics, tatweel and extra spaces are ignored", () => {
  assert.equal(normalizeName("  مُحَمَّـد   "), "محمد");
  assert.deepEqual(find("  اسلام    مصطفي "), ["إسلام  مصطفى"]);
});

test("matches from the first letter, in any part of the name", () => {
  assert.deepEqual(find("ع"), ["أحمد علي", "عبد الرحمن يحيى"]);
  assert.deepEqual(find("رحم"), ["عبد الرحمن يحيى"]);
});

test("empty query returns everyone, unknown returns nothing", () => {
  assert.equal(find("").length, 4);
  assert.deepEqual(find("زينب"), []);
});
