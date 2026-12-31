import { setFee } from "../allocation.js";
import { auth, EmailAuthProvider, reauthenticateWithCredential, updatePassword } from "../firebase.js";
import { html, setHtml, handleSubmit, saved, toast, monthField, readMonth } from "../ui.js";
import { money, monthLabel, parseAmount, currentMonth, today, toCsv, download } from "../util.js";
import { state, allocationOf, saveFeeHistory } from "../store.js";

function exportPeople() {
  const rows = state.people.map((p) => {
    const a = allocationOf(p);
    return [p.name, p.startMonth, p.endMonth ?? "", a.total / 100, a.coveredThrough ?? "", a.overdue / 100, a.credit / 100];
  });
  download(`gam3eya-people-${today()}.csv`,
    toCsv([["الاسم", "شهر البداية", "شهر النهاية", "إجمالي المدفوع", "مغطى حتى", "المتأخر", "رصيد زائد"], ...rows]));
}

function exportPayments() {
  const names = new Map(state.people.map((p) => [p.id, p.name]));
  const rows = [...state.payments].sort((a, b) => a.date.localeCompare(b.date))
    .map((p) => [names.get(p.personId) ?? "", p.amount / 100, p.date, p.note]);
  download(`gam3eya-payments-${today()}.csv`, toCsv([["الاسم", "المبلغ", "التاريخ", "ملاحظة"], ...rows]));
}

export function settingsView(root) {
  const { isAdmin, username } = state.user;
  setHtml(root, html`
    <h1>الإعدادات</h1>
    <p class="muted">أنت مسجل باسم <bdi>${username}</bdi></p>
    ${isAdmin && html`
      <form class="panel" id="fee" novalidate>
        <h2>الاشتراك الشهري</h2>
        <ul class="fees"></ul>
        <label>القيمة الجديدة (ج.م)<input name="amount" inputmode="decimal" autocomplete="off"></label>
        ${monthField("from", "تسري من شهر", currentMonth())}
        <p class="muted">الشهور السابقة لهذا الشهر لا تتغير.</p>
        <p class="form-error" role="alert"></p>
        <button type="submit" class="btn primary">حفظ الاشتراك</button>
      </form>`}
    <form class="panel" id="password" novalidate>
      <h2>تغيير كلمة المرور</h2>
      <input type="text" name="username" autocomplete="username" value="${username}" hidden>
      <label>كلمة المرور الحالية<input type="password" name="current" dir="ltr" autocomplete="current-password"></label>
      <label>كلمة المرور الجديدة<input type="password" name="next" dir="ltr" autocomplete="new-password"></label>
      <p class="form-error" role="alert"></p>
      <button type="submit" class="btn primary">تغيير كلمة المرور</button>
    </form>
    <section class="panel">
      <h2>تصدير البيانات (CSV)</h2>
      <div class="actions">
        <button type="button" class="btn" data-export="people">تصدير الأشخاص</button>
        <button type="button" class="btn" data-export="payments">تصدير الدفعات</button>
      </div>
    </section>`);

  const feeForm = root.querySelector("#fee");
  feeForm?.addEventListener("submit", (event) => {
    event.preventDefault();
    handleSubmit(feeForm, async () => {
      const amount = parseAmount(feeForm.elements.amount.value);
      if (!amount) throw new Error("اكتب قيمة أكبر من صفر.");
      const history = setFee(state.feeHistory, readMonth(feeForm, "from"), amount);
      if (history.length > 40) throw new Error("وصلت للحد الأقصى لتغييرات الاشتراك (40). اختر شهرًا مسجلًا من قبل.");
      await saved(saveFeeHistory(history), "تم حفظ الاشتراك");
    }, () => { feeForm.elements.amount.value = ""; });
  });

  const passwordForm = root.querySelector("#password");
  passwordForm.addEventListener("submit", (event) => {
    event.preventDefault();
    handleSubmit(passwordForm, async () => {
      const { current, next } = passwordForm.elements;
      if (!current.value) throw new Error("اكتب كلمة المرور الحالية.");
      if (next.value.length < 6) throw new Error("كلمة المرور الجديدة 6 أحرف على الأقل.");
      try {
        await reauthenticateWithCredential(auth.currentUser,
          EmailAuthProvider.credential(auth.currentUser.email, current.value));
      } catch (error) {
        if (["auth/invalid-credential", "auth/wrong-password"].includes(error.code)) {
          throw new Error("كلمة المرور الحالية غير صحيحة.");
        }
        throw error;
      }
      await updatePassword(auth.currentUser, next.value);
      toast("تم تغيير كلمة المرور");
    }, () => passwordForm.reset());
  });

  root.querySelector('[data-export="people"]').addEventListener("click", exportPeople);
  root.querySelector('[data-export="payments"]').addEventListener("click", exportPayments);

  return {
    update() {
      const list = root.querySelector(".fees");
      if (list) setHtml(list, state.feeHistory.map((f, i) => html`
        <li><span>${i === 0 && f.fromMonth === "2000-01" ? "من البداية" : `من ${monthLabel(f.fromMonth)}`}</span><strong>${money(f.amount)}</strong></li>`));
    },
  };
}
