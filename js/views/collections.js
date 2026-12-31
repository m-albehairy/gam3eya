import { collectionsByYear, totalCollected } from "../totals.js";
import { html, setHtml } from "../ui.js";
import { money, monthLabel, dateLabel, currentMonth } from "../util.js";
import { state } from "../store.js";

export function collectionsView(root) {
  const open = new Set(); // months the reader expanded, kept across live updates

  root.addEventListener("toggle", (event) => {
    const { month } = event.target.dataset;
    if (!month) return;
    if (event.target.open) open.add(month);
    else open.delete(month);
  }, true); // "toggle" does not bubble

  function update() {
    const names = new Map(state.people.map((p) => [p.id, p.name]));
    const years = collectionsByYear(state.payments, currentMonth());
    setHtml(root, html`
      <h1>التحصيل الشهري</h1>
      <p class="muted">المبالغ النقدية المقبوضة حسب <strong>تاريخ الدفع</strong>، وليست حسب الشهور التي تغطيها الدفعة.
        مثلًا: 200 ج.م دُفعت في يناير تُحسب كلها في يناير.</p>
      <p class="grand">الإجمالي منذ البداية <strong>${money(totalCollected(state.payments))}</strong></p>
      ${years.length === 0 ? html`<p class="empty">لا توجد دفعات بعد.</p>` : years.map((y) => html`
        <section class="year">
          <h2><span>سنة ${y.year}</span><span>${money(y.total)}</span></h2>
          ${y.months.map((m) => html`
            <details data-month="${m.month}" ${open.has(m.month) && html`open`}>
              <summary><span>${monthLabel(m.month)}</span><strong>${money(m.total)}</strong></summary>
              ${m.payments.length === 0 ? html`<p class="muted">لا توجد دفعات في هذا الشهر.</p>` : html`
                <ul>${m.payments.map((p) => html`
                  <li>
                    <a href="#/person/${p.personId}">${names.get(p.personId) ?? "شخص محذوف"}</a>
                    <span class="muted">${dateLabel(p.date)}</span>
                    <strong>${money(p.amount)}</strong>
                  </li>`)}
                </ul>`}
            </details>`)}
        </section>`)}`);
  }
  return { update };
}
