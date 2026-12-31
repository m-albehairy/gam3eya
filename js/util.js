import { firebaseConfig } from "./config.js";

const cairo = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Africa/Cairo", year: "numeric", month: "2-digit", day: "2-digit",
});
export const today = () => cairo.format(new Date()); // YYYY-MM-DD
export const currentMonth = () => today().slice(0, 7);

export const MONTH_NAMES = [
  "يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو",
  "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر",
];
export const monthLabel = (month) => `${MONTH_NAMES[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
export const dateLabel = (date) => `${Number(date.slice(8, 10))} ${monthLabel(date)}`;

/** Piastres to "1,250" or "12.50". */
export function amountText(piastres) {
  return (piastres / 100).toLocaleString("en-US", {
    minimumFractionDigits: piastres % 100 ? 2 : 0, maximumFractionDigits: 2,
  });
}
export const money = (piastres) => `${amountText(piastres)} ج.م`;

export const MAX_AMOUNT = 100_000_000; // one million pounds, in piastres

/** Text to integer piastres without floating point. Accepts Arabic digits. Returns null if invalid. */
export function parseAmount(text) {
  const clean = String(text).trim()
    .replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x660)
    .replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x6f0)
    .replace(/[٫,]/g, ".");
  const match = /^(\d{1,7})(?:\.(\d{1,2}))?$/.exec(clean);
  if (!match) return null;
  const value = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return value > 0 && value <= MAX_AMOUNT ? value : null;
}

export const normalizeUsername = (text) => String(text).trim().toLowerCase();
// Dots may not start, end or repeat, because the name becomes the local part of an email.
export const isValidUsername = (name) =>
  /^[a-z0-9._-]{1,30}$/.test(name) && !/^\.|\.$|\.\./.test(name);
export const usernameEmail = (name) => `${name}@${firebaseConfig.projectId}.firebaseapp.com`;

/** CSV with a BOM so Excel reads Arabic. Text that looks like a formula is neutralised. */
export function toCsv(rows) {
  const cell = (value) => {
    let text = String(value ?? "");
    if (typeof value === "string" && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
    return `"${text.replaceAll('"', '""')}"`;
  };
  return "\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n");
}

export function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const link = Object.assign(document.createElement("a"), { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
