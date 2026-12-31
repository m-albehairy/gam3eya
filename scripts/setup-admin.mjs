// One-time setup: creates the admin account, puts its UID into the rules and the app,
// deploys the rules and writes the first documents.
// Usage: ADMIN_PASSWORD=... node scripts/setup-admin.mjs
// The password is read from the environment and is never written anywhere.
import { readFileSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { auth, get, write, emailOf, projectId, isEmulator } from "./firebase-rest.mjs";

const username = "admin";
const password = process.env.ADMIN_PASSWORD;
if (!password) throw new Error("Set ADMIN_PASSWORD first.");
const credentials = { email: emailOf(username), password, returnSecureToken: true };

let account;
try {
  account = await auth("signUp", credentials);
  console.log("Created the admin account.");
} catch (error) {
  if (!error.message.startsWith("EMAIL_EXISTS")) throw error;
  account = await auth("signInWithPassword", credentials);
  console.log("The admin account already exists.");
}
const { localId: uid, idToken: token } = account;

const patch = (file, pattern, replacement) => {
  const url = new URL(`../${file}`, import.meta.url);
  const text = readFileSync(url, "utf8");
  if (!pattern.test(text)) throw new Error(`Cannot find the admin UID line in ${file}`);
  writeFileSync(url, text.replace(pattern, replacement));
};
patch("js/config.js", /ADMIN_UID = "[^"]*"/, `ADMIN_UID = "${uid}"`);
patch("firestore.rules", /request\.auth\.uid == '[^']*'/, `request.auth.uid == '${uid}'`);
console.log(`Admin UID: ${uid}`);

if (!isEmulator) {
  execFileSync("npx", ["-y", "firebase-tools", "deploy", "--only", "firestore:rules", "--project", projectId],
    { stdio: "inherit", cwd: fileURLToPath(new URL("..", import.meta.url)) });
}

// New rules can take a minute to apply, so retry.
async function ensure(path, data, options) {
  for (let attempt = 1; ; attempt++) {
    const found = await get(path, token);
    if (found.status === 200) return console.log(`${path} already exists.`);
    if (found.status === 404) {
      const result = await write(path, data, token, options);
      if (result.status === 200) return console.log(`Wrote ${path}.`);
    }
    if (attempt === 12) throw new Error(`Could not write ${path} (HTTP ${found.status}).`);
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
}
await ensure(`users/${uid}`, { username, active: true }, { serverTime: "createdAt" });
await ensure("settings/main", { feeHistory: [{ fromMonth: "2000-01", amount: 5000 }] });
console.log("Done.");
