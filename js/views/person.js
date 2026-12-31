import { monthStatus } from "../allocation.js";
import { html, setHtml } from "../ui.js";
import { amountText, money, monthLabel, dateLabel, currentMonth } from "../util.js";
import { state, allocationOf, paymentsOf } from "../store.js";
import { personDialog, paymentDialog, confirmDeletePayment, confirmDeletePerson } from "../forms.js";

export function personView(root, id) {
  const find = () => state.people.find((p) => p.id === id);

  function update() {
    const person = find();
    if (!person) {
      setHtml(root, html`<p class="empty">هذا الشخص غير موجود. <a href="#/">العودة للرئيسية</a></p>`);
      return;
    }
    const now = currentMonth();
    const allocation = allocationOf(person);
    const payments = paymentsOf(id);
    setHtml(root, html`
      <header class="person-head">
        <h1>${person.name}</h1>
        <p class="muted">من ${monthLabel(person.startMonth)}${person.endMonth && ` إلى ${monthLabel(person.endMonth)}`}</p>
      </header>
      <dl class="facts">
        <div><dt>إجمالي المدفوع</dt><dd>${money(allocation.total)}</dd></div>
        <div><dt>مغطى حتى</dt><dd>${allocation.coveredThrough ? monthLabel(allocation.coveredThrough) : "لا يوجد"}</dd></div>
        ${allocation.credit > 0
          ? html`<div><dt>رصيد زائد</dt><dd class="good">${money(allocation.credit)}</dd></div>`
          : html`<div><dt>المتأخر</dt><dd class="${allocation.overdue > 0 ? "bad" : "good"}">${money(allocation.overdue)}</dd></div>`}
      </dl>

      <h2>الشهور</h2>
      ${allocation.months.length === 0 ? html`<p class="muted">لم يبدأ الاشتراك بعد.</p>` : html`
        <ul class="months">${[...allocation.months].reverse().map((m) => {
          const s = monthStatus(person, allocation, state.feeHistory, m.month, now);
          const text = {
            paid: "✓ مدفوع",
            partial: `مدفوع ${amountText(s.paid)}، باقي ${amountText(s.remaining)}`,
            due: `✕ مستحق ${amountText(s.remaining)}`,
            future: "· قادم",
          }[s.status];
          return html`<li class="${s.status}"><span>${monthLabel(m.month)}</span><span>${text}</span></li>`;
        })}</ul>`}

      <h2>سجل الدفعات</h2>
      ${payments.length === 0 ? html`<p class="muted">لا توجد دفعات بعد.</p>` : html`
        <ul class="payments">${payments.map((p) => html`
          <li data-id="${p.id}">
            <div><strong>${money(p.amount)}</strong><span class="muted">${dateLabel(p.date)}</span>
              ${p.note && html`<span class="note">${p.note}</span>`}</div>
            <button type="button" class="btn small" data-act="edit">تعديل</button>
            <button type="button" class="btn small danger-text" data-act="delete">حذف</button>
          </li>`)}
        </ul>`}

      <div class="person-actions">
        <button type="button" class="btn" data-act="edit-person">تعديل البيانات</button>
        <button type="button" class="btn danger-text" data-act="delete-person">حذف الشخص</button>
      </div>
      <div class="bottom-bar">
        <button type="button" class="btn primary" data-act="pay">تسجيل دفعة</button>
      </div>`);
  }

  root.addEventListener("click", (event) => {
    const act = event.target.closest("[data-act]")?.dataset.act;
    if (!act) return;
    const paymentId = event.target.closest("[data-id]")?.dataset.id;
    const payment = state.payments.find((p) => p.id === paymentId);
    if (act === "pay") paymentDialog({ personId: id });
    if (act === "edit") paymentDialog({ payment });
    if (act === "delete") confirmDeletePayment(payment);
    if (act === "edit-person") personDialog(find());
    if (act === "delete-person") confirmDeletePerson(find(), () => { location.hash = "#/"; });
  });
  return { update };
}
