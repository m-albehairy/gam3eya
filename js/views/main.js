import { monthStatus } from "../allocation.js";
import { totalCollected } from "../totals.js";
import { html, setHtml } from "../ui.js";
import { MONTH_NAMES, amountText, money, monthLabel, currentMonth } from "../util.js";
import { state, allocationOf } from "../store.js";
import { personDialog, paymentDialog } from "../forms.js";

// Kept between visits to this screen.
const filters = { year: null, search: "", behind: false };

// Ignore hamza, taa marbuta and alef maqsura differences when searching Arabic names.
const fold = (text) => text.toLowerCase()
  .replace(/[\u064B-\u0652]/g, "").replace(/[أإآ]/g, "ا").replace(/ة/g, "ه").replace(/ى/g, "ي");

function cell(person, allocation, month, now) {
  const s = monthStatus(person, allocation, state.feeHistory, month, now);
  const view = {
    paid: ["✓", "مدفوع بالكامل"],
    partial: [`باقي ${amountText(s.remaining)}`, `مدفوع جزئيًا، باقي ${money(s.remaining)}`],
    due: ["✕", `لم يُدفع، مستحق ${money(s.remaining)}`],
    future: ["·", "لم يحن بعد"],
    outside: ["—", "خارج مدة الاشتراك"],
  }[s.status];
  return html`<td class="${s.status} ${month === now && "now"}" title="${view[1]}">
    <a href="#/person/${person.id}" tabindex="-1" aria-label="${person.name}، ${monthLabel(month)}: ${view[1]}">${view[0]}</a></td>`;
}

function summary(rows, now) {
  const cash = state.payments.filter((p) => p.date.startsWith(now)).reduce((sum, p) => sum + p.amount, 0);
  const dues = rows.map((r) => ({ ...r, month: monthStatus(r.person, r.allocation, state.feeHistory, now, now) }))
    .filter((r) => r.month.status !== "outside");
  const expected = dues.reduce((sum, r) => sum + r.month.fee, 0);
  const covered = dues.reduce((sum, r) => sum + r.month.paid, 0);
  const overdue = rows.reduce((sum, r) => sum + r.allocation.overdue, 0);
  const waiting = dues.filter((r) => r.month.remaining > 0);
  return html`
    <h1>تحصيل ${monthLabel(now)}</h1>
    <p class="covered"><strong>${amountText(covered)}</strong> من ${money(expected)}</p>
    <div class="tally" role="img" aria-label="${dues.length - waiting.length} من ${dues.length} أكملوا الشهر">
      ${[...dues].sort((a, b) => b.month.paid - a.month.paid).map((r) =>
        html`<i style="--fill:${Math.round((r.month.paid / r.month.fee) * 100)}%"></i>`)}
    </div>
    <dl>
      <div><dt>المقبوض هذا الشهر</dt><dd>${money(cash)}</dd></div>
      <div><dt>إجمالي المستحق غير المدفوع</dt><dd class="${overdue > 0 && "bad"}">${money(overdue)}</dd></div>
    </dl>
    ${waiting.length > 0 ? html`
      <details>
        <summary>لم يكملوا هذا الشهر (${waiting.length})</summary>
        <ul class="chips">${waiting.map((r) => html`
          <li><a href="#/person/${r.person.id}">${r.person.name} <small>باقي ${amountText(r.month.remaining)}</small></a></li>`)}
        </ul>
      </details>` : dues.length > 0 && html`<p class="all-done">✓ الجميع أكملوا هذا الشهر</p>`}`;
}

export function mainView(root) {
  const now = currentMonth();
  filters.year ??= Number(now.slice(0, 4));
  setHtml(root, html`
    <section class="summary"></section>
    <a class="total-card" href="#/collections">
      <span>إجمالي المحصَّل منذ البداية</span>
      <strong></strong>
      <small>حسب تاريخ الدفع — اضغط لعرض كل شهر</small>
    </a>
    <section class="ledger">
      <div class="toolbar">
        <input type="search" placeholder="ابحث بالاسم" aria-label="ابحث بالاسم" value="${filters.search}">
        <label class="check"><input type="checkbox" ${filters.behind && html`checked`}> المتأخرون فقط</label>
        <div class="years" role="group" aria-label="السنة">
          <button type="button" class="btn" data-year="-1" aria-label="السنة السابقة">›</button>
          <output></output>
          <button type="button" class="btn" data-year="1" aria-label="السنة التالية">‹</button>
        </div>
      </div>
      <div class="grid-scroll" tabindex="0"></div>
      <p class="legend">
        <span class="paid">✓ مدفوع</span><span class="partial">جزئي</span><span class="due">✕ مستحق</span>
        <span class="future">· قادم</span><span class="outside">— خارج المدة</span>
      </p>
    </section>
    <div class="bottom-bar">
      <button type="button" class="btn primary" data-pay>تسجيل دفعة</button>
      <button type="button" class="btn" data-add>إضافة شخص</button>
    </div>`);

  const grid = root.querySelector(".grid-scroll");
  let scrolled = false;

  function update() {
    const rows = state.people.map((person) => ({ person, allocation: allocationOf(person) }));
    setHtml(root.querySelector(".summary"), keepOpen(() => summary(rows, now)));
    root.querySelector(".total-card strong").textContent = money(totalCollected(state.payments));
    root.querySelector("output").textContent = filters.year;
    const months = MONTH_NAMES.map((name, i) => ({ name, id: `${filters.year}-${String(i + 1).padStart(2, "0")}` }));
    const term = fold(filters.search.trim());
    const visible = rows.filter((r) => fold(r.person.name).includes(term) && (!filters.behind || r.allocation.overdue > 0));
    root.querySelector("[data-pay]").disabled = state.people.length === 0;

    if (visible.length === 0) {
      setHtml(grid, html`<p class="empty">${state.people.length === 0
        ? "لا يوجد أشخاص بعد. اضغط «إضافة شخص» للبدء."
        : "لا توجد نتائج مطابقة."}</p>`);
      return;
    }
    setHtml(grid, html`
      <table>
        <thead><tr><th scope="col">الاسم</th>${months.map((m) =>
          html`<th scope="col" class="${m.id === now && "now"}">${m.name}</th>`)}</tr></thead>
        <tbody>${visible.map(({ person, allocation }) => html`
          <tr><th scope="row"><a href="#/person/${person.id}">${person.name}</a></th>
          ${months.map((m) => cell(person, allocation, m.id, now))}</tr>`)}
        </tbody>
      </table>`);
    if (!scrolled) {
      scrolled = true;
      // Wait for the web font, which changes the column widths.
      document.fonts.ready.then(() =>
        grid.querySelector("thead .now")?.scrollIntoView({ inline: "center", block: "nearest" }));
    }
  }

  // Keep the "not completed" list open across live updates.
  function keepOpen(build) {
    const open = root.querySelector(".summary details")?.open;
    const content = build();
    if (open) queueMicrotask(() => { const d = root.querySelector(".summary details"); if (d) d.open = true; });
    return content;
  }

  root.querySelector('[type="search"]').addEventListener("input", (e) => { filters.search = e.target.value; update(); });
  root.querySelector('[type="checkbox"]').addEventListener("change", (e) => { filters.behind = e.target.checked; update(); });
  root.querySelectorAll("[data-year]").forEach((button) => button.addEventListener("click", () => {
    filters.year += Number(button.dataset.year);
    update();
  }));
  root.querySelector("[data-add]").addEventListener("click", () => personDialog());
  root.querySelector("[data-pay]").addEventListener("click", () => paymentDialog());
  return { update };
}
