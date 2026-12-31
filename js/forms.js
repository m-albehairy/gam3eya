import { previewPayment, sumAmounts } from "./allocation.js";
import { yearControl, optionalMonth } from "./month.js";
import { personPicker, bindPersonPicker } from "./person-picker.js";
import { html, setHtml, openDialog, saved, monthField, readMonth } from "./ui.js";
import { amountText, money, monthLabel, parseAmount, today, currentMonth } from "./util.js";
import {
  state, paymentsOf, addPerson, updatePerson, deletePerson, addPayment, updatePayment, deletePayment,
} from "./store.js";

export function personDialog(person) {
  openDialog({
    title: person ? "تعديل بيانات الشخص" : "إضافة شخص",
    submit: person ? "حفظ التعديل" : "إضافة",
    body: html`
      <label>الاسم<input name="personName" maxlength="80" autocomplete="off" value="${person?.name ?? ""}"></label>
      ${monthField("start", "شهر البداية", person?.startMonth ?? currentMonth())}
      ${monthField("end", "شهر النهاية (اختياري)", person?.endMonth, { optional: true })}`,
    onOpen(form) {
      const { endMonth: month, endYear: year } = form.elements;
      month.addEventListener("change", () => {
        const next = yearControl(month.value, year.value);
        year.disabled = next.disabled;
        year.value = next.value;
      });
    },
    async onSubmit(form) {
      const data = {
        name: form.elements.personName.value.trim(),
        startMonth: readMonth(form, "start"),
        endMonth: optionalMonth(form.elements.endMonth.value, form.elements.endYear.value),
      };
      if (!data.name) throw new Error("اكتب اسم الشخص.");
      if (data.endMonth && data.endMonth < data.startMonth) throw new Error("شهر النهاية قبل شهر البداية.");
      await saved(person ? updatePerson(person.id, data) : addPerson(data),
        person ? "تم حفظ التعديل" : "تمت الإضافة");
    },
  });
}

function preview(form, payment) {
  const box = form.querySelector(".preview");
  const person = state.people.find((p) => p.id === form.elements.personId.value);
  const amount = parseAmount(form.elements.amount.value);
  if (!person || !amount) {
    setHtml(box, html`<p class="muted">اختر الشخص واكتب المبلغ لترى الشهور التي سيغطيها.</p>`);
    return;
  }
  const others = paymentsOf(person.id).filter((p) => p.id !== payment?.id);
  const { months, credit } = previewPayment(person, sumAmounts(others), amount, state.feeHistory);
  const shown = months.length > 14 ? [...months.slice(0, 12), null, months.at(-1)] : months;
  setHtml(box, html`
    <h3>هذه الدفعة تغطي</h3>
    <ul>
      ${shown.map((m) => m === null ? html`<li class="muted">…</li>` : html`
        <li class="${m.remaining ? "partial" : "paid"}">
          <span>${monthLabel(m.month)}</span>
          <span>${m.remaining ? `جزئي، باقي ${amountText(m.remaining)}` : "✓ مكتمل"}</span>
        </li>`)}
    </ul>
    ${credit > 0 && html`<p>رصيد زائد بعد شهر النهاية: <strong>${money(credit)}</strong></p>`}`);
}

export function paymentDialog({ personId, payment } = {}) {
  const selected = payment?.personId ?? personId ?? "";
  openDialog({
    title: payment ? "تعديل دفعة" : "تسجيل دفعة",
    submit: payment ? "حفظ التعديل" : "حفظ الدفعة",
    body: html`
      ${personPicker(state.people.find((p) => p.id === selected))}
      <label>المبلغ (ج.م)
        <input name="amount" inputmode="decimal" autocomplete="off" ${selected && html`autofocus`} value="${payment ? payment.amount / 100 : ""}">
      </label>
      <label>التاريخ<input type="date" name="date" value="${payment?.date ?? today()}"></label>
      <label>ملاحظة (اختياري)<input name="note" maxlength="200" autocomplete="off" value="${payment?.note ?? ""}"></label>
      <div class="preview" aria-live="polite"></div>`,
    onOpen(form) {
      bindPersonPicker(form, () => state.people, () => preview(form, payment));
      form.addEventListener("input", () => preview(form, payment));
      preview(form, payment);
    },
    async onSubmit(form) {
      const data = {
        personId: form.elements.personId.value,
        amount: parseAmount(form.elements.amount.value),
        date: form.elements.date.value,
        note: form.elements.note.value.trim(),
      };
      if (!state.people.some((p) => p.id === data.personId)) throw new Error("اختر الشخص من القائمة.");
      if (!data.amount) throw new Error("اكتب مبلغًا أكبر من صفر، وبحد أقصى خانتين بعد العلامة العشرية.");
      if (!data.date) throw new Error("اختر التاريخ.");
      await saved(payment ? updatePayment(payment.id, data) : addPayment(data),
        payment ? "تم حفظ التعديل" : "تم حفظ الدفعة");
    },
  });
}

export function confirmDeletePayment(payment) {
  openDialog({
    title: "حذف الدفعة؟",
    submit: "حذف الدفعة",
    danger: true,
    body: html`<p>سيتم حذف دفعة بقيمة ${money(payment.amount)} وإعادة حساب الشهور.</p>`,
    onSubmit: () => saved(deletePayment(payment.id), "تم حذف الدفعة"),
  });
}

export function confirmDeletePerson(person, onDeleted) {
  openDialog({
    title: `حذف ${person.name}؟`,
    submit: "حذف الشخص ودفعاته",
    danger: true,
    body: html`<p>تحذير: سيتم حذف الشخص <strong>وكل دفعاته (${paymentsOf(person.id).length})</strong> نهائيًا.</p>`,
    async onSubmit() {
      if (!navigator.onLine) throw new Error("الحذف يحتاج اتصالًا بالإنترنت.");
      await saved(deletePerson(person.id), "تم الحذف");
      onDeleted?.();
    },
  });
}
