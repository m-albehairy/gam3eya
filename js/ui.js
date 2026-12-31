import { MONTH_NAMES, currentMonth } from "./util.js";

class Safe {
  constructor(text) { this.text = text; }
  toString() { return this.text; }
}
const escape = (value) => String(value).replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const render = (value) => {
  if (value instanceof Safe) return value.text;
  if (Array.isArray(value)) return value.map(render).join("");
  if (value === null || value === undefined || value === false) return "";
  return escape(value);
};
/** Template tag: every interpolated value is escaped unless it is itself an html`` result. */
export const html = (strings, ...values) =>
  new Safe(strings.reduce((out, part, i) => out + render(values[i - 1]) + part));

export const setHtml = (element, content) => { element.innerHTML = render(content); };

export function toast(message, isError = false) {
  const box = document.querySelector("#toast");
  box.textContent = message;
  box.className = isError ? "show error" : "show";
  clearTimeout(box.timer);
  box.timer = setTimeout(() => { box.className = ""; }, isError ? 6000 : 3500);
}

export function errorText(error) {
  const known = {
    "permission-denied": "ليست لديك صلاحية لهذا الإجراء.",
    "unavailable": "تعذّر الاتصال. تأكد من الإنترنت وحاول مرة أخرى.",
    "auth/network-request-failed": "تعذّر الاتصال. تأكد من الإنترنت وحاول مرة أخرى.",
    "auth/too-many-requests": "محاولات كثيرة. انتظر قليلًا ثم حاول مرة أخرى.",
    "auth/email-already-in-use": "اسم المستخدم مستخدم بالفعل.",
    "auth/weak-password": "كلمة المرور قصيرة. اكتب 6 أحرف على الأقل.",
  };
  return known[error?.code] ?? "حدث خطأ ولم يتم الحفظ. حاول مرة أخرى.";
}

/**
 * Wait for a Firestore write. Offline writes are queued and never acknowledged,
 * so stop waiting after a few seconds and say what will happen.
 */
export async function saved(write, message) {
  let waiting = true;
  write.catch((error) => { if (!waiting) toast(errorText(error), true); });
  const result = await Promise.race([
    write.then(() => "ok"),
    new Promise((resolve) => setTimeout(() => resolve("queued"), 4000)),
  ]);
  waiting = false;
  toast(result === "ok" ? message : "لا يوجد اتصال. سيُحفظ عند عودة الإنترنت، فلا تغلق الصفحة.");
}

/** Bottom sheet / dialog with a form. onSubmit throws an Error("رسالة") to keep it open. */
export function openDialog({ title, body, submit, danger = false, onSubmit, onOpen }) {
  const dialog = document.createElement("dialog");
  setHtml(dialog, html`
    <form novalidate>
      <h2>${title}</h2>
      ${body}
      <p class="form-error" role="alert"></p>
      <div class="actions">
        <button type="submit" class="btn ${danger ? "danger" : "primary"}">${submit}</button>
        <button type="button" class="btn" data-close>إلغاء</button>
      </div>
    </form>`);
  document.body.append(dialog);
  const form = dialog.querySelector("form");
  dialog.addEventListener("close", () => dialog.remove());
  dialog.querySelector("[data-close]").addEventListener("click", () => dialog.close());
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    handleSubmit(form, onSubmit, () => dialog.close());
  });
  dialog.showModal();
  onOpen?.(form);
}

export async function handleSubmit(form, action, done) {
  const button = form.querySelector('[type="submit"]');
  const error = form.querySelector(".form-error");
  if (button.disabled) return;
  button.disabled = true;
  error.textContent = "";
  try {
    await action(form);
    done?.();
  } catch (failure) {
    console.error(failure);
    error.textContent = failure.code ? errorText(failure) : failure.message;
  } finally {
    button.disabled = false;
  }
}

export const closeDialogs = () => document.querySelectorAll("dialog").forEach((d) => d.close());

/** Month + year selects. <input type="month"> is missing in several browsers. */
export function monthField(name, label, value, { optional = false } = {}) {
  const now = Number(currentMonth().slice(0, 4));
  const year = value ? Number(value.slice(0, 4)) : now;
  const noYear = optional && !value;
  const first = Math.min(now - 10, year);
  const last = Math.max(now + 10, year);
  const years = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  const month = value ? value.slice(5, 7) : "";
  return html`
    <fieldset class="month-field">
      <legend>${label}</legend>
      <select name="${name}Month" aria-label="${label}: الشهر">
        ${optional && html`<option value="">بدون</option>`}
        ${MONTH_NAMES.map((text, i) => {
          const v = String(i + 1).padStart(2, "0");
          return html`<option value="${v}" ${v === month && html`selected`}>${text}</option>`;
        })}
      </select>
      <select name="${name}Year" aria-label="${label}: السنة" ${noYear && html`disabled`}>
        ${optional && html`<option value="" ${noYear && html`selected`}></option>`}
        ${years.map((y) => html`<option ${!noYear && y === year && html`selected`}>${y}</option>`)}
      </select>
    </fieldset>`;
}

export function readMonth(form, name) {
  const month = form.elements[`${name}Month`].value;
  return month ? `${form.elements[`${name}Year`].value}-${month}` : null;
}
