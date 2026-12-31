import { monthStatus } from "../allocation.js";
import { totalCollected } from "../totals.js";
import { rowStatus, sortRows, SORTS } from "../rows.js";
import { html, setHtml } from "../ui.js";
import { MONTH_NAMES, amountText, money, monthLabel, currentMonth } from "../util.js";
import { state, allocationOf } from "../store.js";
import { personDialog, paymentDialog } from "../forms.js";

// Kept between visits to this screen.
const filters = { year: null, search: "", behind: false };

// The view and sort last chosen on this device. The "-v2" key makes every device
// open the list once, whatever it remembered before the list existed.
const VIEW_KEY = "gam3eya-view-v2";
const SORT_KEY = "gam3eya-sort";
const VIEWS = [["list", "قائمة"], ["cards", "كروت"], ["table", "جدول"]];

function recall(key, choices, fallback) {
  try {
    const value = localStorage.getItem(key);
    if (choices.some(([id]) => id === value)) return value;
  } catch { /* storage can be blocked */ }
  return fallback;
}
function remember(key, value) {
  try { localStorage.setItem(key, value); } catch { /* the choice just is not remembered */ }
}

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

function card({ person, allocation }, now) {
  const s = monthStatus(person, allocation, state.feeHistory, now, now);
  const thisMonth = {
    paid: "✓ مدفوع",
    partial: `جزئي، باقي ${money(s.remaining)}`,
    due: `✕ لم يُدفع، مستحق ${money(s.remaining)}`,
    outside: "خارج مدة الاشتراك",
  }[s.status];
  return html`
    <li><a class="person-card ${s.status}" href="#/person/${person.id}">
      <strong class="name">${person.name}</strong>
      <span class="status ${s.status}">هذا الشهر: ${thisMonth}</span>
      <span class="line"><span>مغطى حتى</span><b>${allocation.coveredThrough ? monthLabel(allocation.coveredThrough) : "لا يوجد"}</b></span>
      ${allocation.overdue > 0 ? html`<span class="line"><span>المتأخر</span><b class="bad">${money(allocation.overdue)}</b></span>`
        : allocation.credit > 0 ? html`<span class="line"><span>رصيد زائد</span><b class="good">${money(allocation.credit)}</b></span>`
        : html`<span class="line"><span>المتأخر</span><b class="good">لا يوجد</b></span>`}
    </a></li>`;
}

function listRow({ person, allocation }, now) {
  const { kind, amount } = rowStatus(person, allocation, state.feeHistory, now);
  const text = {
    behind: `عليه ${amountText(amount)} ج`,
    partial: `باقي ${amountText(amount)} ج`,
    paid: "مدفوع",
    ahead: `مقدم ${amountText(amount)} ج`,
    upcoming: "لم يبدأ",
  }[kind];
  return html`
    <li><a href="#/person/${person.id}">
      <span class="who">
        <span class="name">${person.name}</span>
        <small>${allocation.coveredThrough ? `مغطى حتى ${monthLabel(allocation.coveredThrough)}` : "لا يوجد شهر مغطى"}</small>
      </span>
      <b class="amount ${kind}">${text}</b>
    </a></li>`;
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
  let sort = recall(SORT_KEY, SORTS, "overdue");
  setHtml(root, html`
    <div class="view-switch" role="group" aria-label="طريقة العرض">
      ${VIEWS.map(([id, label]) => html`<button type="button" data-view="${id}">${label}</button>`)}
    </div>
    <section class="summary"></section>
    <a class="total-card" href="#/collections">
      <span>إجمالي المحصَّل منذ البداية</span>
      <strong></strong>
      <small>حسب تاريخ الدفع — اضغط لعرض كل شهر</small>
    </a>
    <section class="ledger">
      <div class="toolbar">
        <div class="find">
          <input type="search" placeholder="ابحث بالاسم" aria-label="ابحث بالاسم" value="${filters.search}">
          <select class="sort" aria-label="ترتيب الأشخاص">
            ${SORTS.map(([id, label]) => html`<option value="${id}" ${id === sort && html`selected`}>${label}</option>`)}
          </select>
        </div>
        <label class="check"><input type="checkbox" ${filters.behind && html`checked`}> المتأخرون فقط</label>
        <div class="years" role="group" aria-label="السنة">
          <button type="button" class="btn" data-year="-1" aria-label="السنة السابقة">›</button>
          <output></output>
          <button type="button" class="btn" data-year="1" aria-label="السنة التالية">‹</button>
        </div>
      </div>
      <ul class="rows"></ul>
      <ul class="cards"></ul>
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
  const cards = root.querySelector(".cards");
  const list = root.querySelector(".rows");
  let mode = recall(VIEW_KEY, VIEWS, "list");
  let scrolled = false;

  function update() {
    const rows = state.people.map((person) => ({ person, allocation: allocationOf(person) }));
    setHtml(root.querySelector(".summary"), keepOpen(() => summary(rows, now)));
    root.querySelector(".total-card strong").textContent = money(totalCollected(state.payments));
    root.querySelector("output").textContent = filters.year;
    const months = MONTH_NAMES.map((name, i) => ({ name, id: `${filters.year}-${String(i + 1).padStart(2, "0")}` }));
    const term = fold(filters.search.trim());
    const visible = sortRows(rows.filter((r) => fold(r.person.name).includes(term) && (!filters.behind || r.allocation.overdue > 0)), sort);
    root.querySelector("[data-pay]").disabled = state.people.length === 0;

    const asCards = mode === "cards";
    root.querySelectorAll("[data-view]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === mode)));
    const asTable = mode === "table";
    list.hidden = mode !== "list";
    cards.hidden = !asCards;
    grid.hidden = !asTable;
    root.querySelector(".years").hidden = !asTable;
    root.querySelector(".legend").hidden = !asTable;

    if (visible.length === 0) {
      const empty = state.people.length === 0 ? "لا يوجد أشخاص بعد. اضغط «إضافة شخص» للبدء." : "لا توجد نتائج مطابقة.";
      setHtml(grid, html`<p class="empty">${empty}</p>`);
      setHtml(cards, html`<li class="empty">${empty}</li>`);
      setHtml(list, html`<li class="empty">${empty}</li>`);
      return;
    }
    if (mode === "list") {
      setHtml(list, visible.map((row) => listRow(row, now)));
      return;
    }
    if (asCards) {
      setHtml(cards, visible.map((row) => card(row, now)));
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

  root.querySelectorAll("[data-view]").forEach((button) => button.addEventListener("click", () => {
    mode = button.dataset.view;
    remember(VIEW_KEY, mode);
    update();
  }));
  root.querySelector(".sort").addEventListener("change", (event) => {
    sort = event.target.value;
    remember(SORT_KEY, sort);
    update();
  });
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
