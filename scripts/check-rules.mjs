// Proves the security rules deny what they must. Creates temporary accounts and removes them.
// Usage: ADMIN_PASSWORD=... node scripts/check-rules.mjs
import { randomBytes } from "node:crypto";
import { auth, get, write, remove, emailOf } from "./firebase-rest.mjs";

const password = process.env.ADMIN_PASSWORD;
if (!password) throw new Error("Set ADMIN_PASSWORD to the current admin password.");
const admin = await auth("signInWithPassword", { email: emailOf("admin"), password, returnSecureToken: true });

let failures = 0;
async function expect(wanted, label, request) {
  const { status } = await request;
  const got = status === 403 ? "denied" : status === 200 ? "allowed" : `HTTP ${status}`;
  const ok = got === wanted;
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"}  ${wanted.padEnd(7)} ${label}${ok ? "" : ` (got ${got})`}`);
}

const tag = randomBytes(4).toString("hex");
const accounts = [];
async function account(role) {
  const created = await auth("signUp", {
    email: emailOf(`check-${role}-${tag}`), password: randomBytes(18).toString("base64"), returnSecureToken: true,
  });
  accounts.push(created);
  return { uid: created.localId, token: created.idToken };
}

const person = { name: "فحص", startMonth: "2026-01", endMonth: null };
const personPath = `people/check-${tag}`;
const payment = (createdBy, amount = 5000) =>
  ({ personId: `check-${tag}`, amount, date: "2026-01-15", note: "", createdBy });
const stamp = { serverTime: "createdAt" };

try {
  const stranger = await account("stranger");
  const disabled = await account("disabled");
  const member = await account("member");
  await expect("allowed", "admin adds a disabled user",
    write(`users/${disabled.uid}`, { username: `check-disabled-${tag}`, active: false }, admin.idToken, stamp));
  await expect("allowed", "admin adds an active user",
    write(`users/${member.uid}`, { username: `check-member-${tag}`, active: true }, admin.idToken, stamp));
  await expect("allowed", "admin adds a test person", write(personPath, person, admin.idToken, stamp));

  // Rewrite the real fee history unchanged, so a broken rule cannot damage it.
  const settings = await get("settings/main", admin.idToken);
  const history = settings.body.fields.feeHistory.arrayValue.values.map((v) => ({
    fromMonth: v.mapValue.fields.fromMonth.stringValue, amount: Number(v.mapValue.fields.amount.integerValue),
  }));

  for (const [who, user] of [
    ["signed-out visitor", {}], ["account without a users document", stranger], ["disabled user", disabled],
  ]) {
    const { token, uid = "nobody" } = user;
    await expect("denied", `${who}: read people`, get("people", token));
    await expect("denied", `${who}: read payments`, get("payments", token));
    await expect("denied", `${who}: read settings`, get("settings/main", token));
    await expect("denied", `${who}: list users`, get("users", token));
    await expect("denied", `${who}: add a person`, write(`people/x-${tag}`, person, token, stamp));
    await expect("denied", `${who}: add a payment`, write(`payments/x-${tag}`, payment(uid), token, stamp));
    await expect("denied", `${who}: make themselves a user`,
      write(`users/${uid}`, { username: `x-${tag}`, active: true }, token, stamp));
    await expect("denied", `${who}: change the fee`, write("settings/main", { feeHistory: history }, token));
  }

  const { token, uid } = member;
  await expect("allowed", "regular user: read people", get("people", token));
  await expect("allowed", "regular user: read settings", get("settings/main", token));
  await expect("allowed", "regular user: add a payment", write(`payments/check-${tag}`, payment(uid), token, stamp));
  await expect("allowed", "regular user: delete a payment", remove(`payments/check-${tag}`, token));
  await expect("denied", "regular user: list users", get("users", token));
  await expect("denied", "regular user: read another user", get(`users/${disabled.uid}`, token));
  await expect("denied", "regular user: add a user",
    write(`users/${stranger.uid}`, { username: `x-${tag}`, active: true }, token, stamp));
  await expect("denied", "regular user: enable a disabled user",
    write(`users/${disabled.uid}`, { username: `check-disabled-${tag}`, active: true }, token, stamp));
  await expect("denied", "regular user: change the fee", write("settings/main", { feeHistory: history }, token));
  await expect("denied", "negative amount", write(`payments/x-${tag}`, payment(uid, -100), token, stamp));
  await expect("denied", "zero amount", write(`payments/x-${tag}`, payment(uid, 0), token, stamp));
  await expect("denied", "fractional amount", write(`payments/x-${tag}`, payment(uid, 10.5), token, stamp));
  await expect("denied", "payment in someone else's name",
    write(`payments/x-${tag}`, payment("someone-else"), token, stamp));
  await expect("denied", "payment for a missing person",
    write(`payments/x-${tag}`, { ...payment(uid), personId: "missing" }, token, stamp));
  await expect("denied", "bad month", write(`people/x-${tag}`, { ...person, startMonth: "2026-13" }, token, stamp));
  await expect("denied", "extra field", write(`people/x-${tag}`, { ...person, extra: 1 }, token, stamp));
  await expect("denied", "admin writes an invalid fee",
    write("settings/main", { feeHistory: [...history, { fromMonth: "2026-01", amount: -1 }] }, admin.idToken));
  await expect("allowed", "admin saves the fee", write("settings/main", { feeHistory: history }, admin.idToken));
  await expect("denied", "unknown collection", write(`other/x-${tag}`, { a: 1 }, admin.idToken));
} finally {
  await remove(`payments/check-${tag}`, admin.idToken);
  await remove(personPath, admin.idToken);
  for (const created of accounts) {
    await remove(`users/${created.localId}`, admin.idToken);
    await auth("delete", { idToken: created.idToken });
  }
}
console.log(failures ? `\n${failures} check(s) FAILED` : "\nAll checks passed.");
process.exitCode = failures ? 1 : 0;
