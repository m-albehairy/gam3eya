import { ADMIN_UID } from "../config.js";
import { html, setHtml, handleSubmit, saved, toast, openDialog, errorText } from "../ui.js";
import { normalizeUsername, isValidUsername } from "../util.js";
import { createUser, setUserActive, watchUsers } from "../store.js";

export function usersView(root) {
  setHtml(root, html`
    <h1>المستخدمون</h1>
    <ul class="users"><li class="muted">جارٍ التحميل…</li></ul>
    <form class="panel" novalidate>
      <h2>إضافة مستخدم</h2>
      <label>اسم المستخدم<input name="username" dir="ltr" autocapitalize="none" autocomplete="off" spellcheck="false" maxlength="30"></label>
      <label>كلمة المرور<input name="password" type="password" dir="ltr" autocomplete="new-password"></label>
      <p class="muted">الاسم بحروف إنجليزية صغيرة وأرقام و . - _ وكلمة المرور 6 أحرف على الأقل.</p>
      <p class="form-error" role="alert"></p>
      <button type="submit" class="btn primary">إضافة المستخدم</button>
    </form>`);

  let users = [];
  const list = root.querySelector(".users");
  const stop = watchUsers((next) => {
    users = next;
    setHtml(list, users.map((u) => html`
      <li>
        <div><strong dir="ltr">${u.username}</strong>
          <span class="tag ${u.active ? "on" : "off"}">${u.id === ADMIN_UID ? "المدير" : u.active ? "مفعّل" : "موقوف"}</span></div>
        ${u.id !== ADMIN_UID && html`
          <button type="button" class="btn small" data-uid="${u.id}">${u.active ? "إيقاف" : "تفعيل"}</button>`}
      </li>`));
  }, (error) => toast(errorText(error), true));

  list.addEventListener("click", (event) => {
    const user = users.find((u) => u.id === event.target.closest("[data-uid]")?.dataset.uid);
    if (!user) return;
    if (!user.active) {
      saved(setUserActive(user.id, true), "تم تفعيل المستخدم").catch((e) => toast(errorText(e), true));
      return;
    }
    openDialog({
      title: `إيقاف ${user.username}؟`,
      submit: "إيقاف المستخدم",
      danger: true,
      body: html`<p>لن يستطيع رؤية البيانات أو تعديلها حتى تعيد تفعيله.</p>`,
      onSubmit: () => saved(setUserActive(user.id, false), "تم إيقاف المستخدم"),
    });
  });

  const form = root.querySelector("form");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    handleSubmit(form, async () => {
      const username = normalizeUsername(form.elements.username.value);
      const password = form.elements.password.value;
      if (!isValidUsername(username)) throw new Error("اسم المستخدم غير صالح. استخدم حروفًا إنجليزية وأرقامًا و . - _");
      if (password.length < 6) throw new Error("كلمة المرور 6 أحرف على الأقل.");
      await createUser(username, password);
      toast("تمت إضافة المستخدم");
    }, () => form.reset());
  });
  return { update() {}, destroy: stop };
}
