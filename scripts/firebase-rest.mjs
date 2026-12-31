// Small REST helpers for the setup and check scripts. No dependencies.
// Set FIREBASE_AUTH_EMULATOR_HOST and FIRESTORE_EMULATOR_HOST to run against the emulators.
import { readFileSync } from "node:fs";

const config = readFileSync(new URL("../js/config.js", import.meta.url), "utf8");
const setting = (name) => config.match(new RegExp(`${name}: "([^"]+)"`))[1];
export const apiKey = setting("apiKey");
export const projectId = setting("projectId");

const authHost = process.env.FIREBASE_AUTH_EMULATOR_HOST;
const storeHost = process.env.FIRESTORE_EMULATOR_HOST;
export const isEmulator = Boolean(authHost && storeHost);
const authBase = authHost ? `http://${authHost}/identitytoolkit.googleapis.com/v1` : "https://identitytoolkit.googleapis.com/v1";
const root = `projects/${projectId}/databases/(default)/documents`;
const storeBase = `${storeHost ? `http://${storeHost}` : "https://firestore.googleapis.com"}/v1/${root}`;

export const emailOf = (username) => `${username}@${projectId}.firebaseapp.com`;

export async function auth(method, body) {
  const response = await fetch(`${authBase}/accounts:${method}?key=${apiKey}`, {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error?.message ?? response.statusText);
  return data;
}

const encode = (v) => {
  if (v === null) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (Number.isInteger(v)) return { integerValue: String(v) };
  if (typeof v === "number") return { doubleValue: v };
  if (typeof v === "string") return { stringValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encode) } };
  return { mapValue: { fields: encodeFields(v) } };
};
const encodeFields = (data) => Object.fromEntries(Object.entries(data).map(([k, v]) => [k, encode(v)]));

async function call(url, token, options = {}) {
  const headers = { "Content-Type": "application/json", ...(token && { Authorization: `Bearer ${token}` }) };
  const response = await fetch(url, { ...options, headers });
  return { status: response.status, body: await response.json().catch(() => ({})) };
}

export const get = (path, token) => call(`${storeBase}/${path}`, token);
export const remove = (path, token) => call(`${storeBase}/${path}`, token, { method: "DELETE" });

/** Write a whole document. `serverTime` names a field set to the request time, as the app does. */
export function write(path, data, token, { serverTime } = {}) {
  const update = { name: `${root}/${path}`, fields: encodeFields(data) };
  const writes = [{
    update,
    ...(serverTime && { updateTransforms: [{ fieldPath: serverTime, setToServerValue: "REQUEST_TIME" }] }),
  }];
  return call(`${storeBase}:commit`, token, { method: "POST", body: JSON.stringify({ writes }) });
}
