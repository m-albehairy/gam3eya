import {
  auth, db, doc, onSnapshot, onAuthStateChanged, signInWithEmailAndPassword, signOut,
} from "./firebase.js";
import { ADMIN_UID } from "./config.js";
import { html, setHtml, handleSubmit, closeDialogs } from "./ui.js";
import { normalizeUsername, isValidUsername, usernameEmail } from "./util.js";
import { state, startData, stopData } from "./store.js";
import { mainView } from "./views/main.js";
import { personView } from "./views/person.js";
import { usersView } from "./views/users.js";
import { settingsView } from "./views/settings.js";
import { collectionsView } from "./views/collections.js";
import { credit } from "./credit.js";

const app = document.querySelector("#app");
const NO_ACCESS = "لا يمكنك الدخول: هذا الحساب موقوف أو غير مصرح له. تواصل مع المدير.";

let view = null;
let stopProfile = null;
let loginMessage = "";

function leaveView() {
  view?.destroy?.();
  view = null;
  closeDialogs();
}

function loginView() {
  leaveView();
  setHtml(app, html`
    <main class="login">
      <form novalidate>
        <h1>الجمعية</h1>
        <div class="byline">${credit()}</div>
        <label>اسم المستخدم<input name="username" dir="ltr" autocomplete="username" autocapitalize="none" spellcheck="false"></label>
        <label>كلمة المرور<input name="password" type="password" dir="ltr" autocomplete="current-password"></label>
        <p class="form-error" role="alert">${loginMessage}</p>
        <button type="submit" class="btn primary">دخول</button>
      </form>
    </main>`);
  const form = app.querySelector("form");
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    loginMessage = "";
    handleSubmit(form, async () => {
      const username = normalizeUsername(form.elements.username.value);
      const password = form.elements.password.value;
      const wrong = new Error("اسم المستخدم أو كلمة المرور غير صحيحة.");
      if (!isValidUsername(username) || !password) throw wrong;
      try {
        await signInWithEmailAndPassword(auth, usernameEmail(username), password);
      } catch (error) {
        if (error.code === "auth/user-disabled") throw new Error(NO_ACCESS);
        if (["auth/invalid-credential", "auth/user-not-found", "auth/wrong-password", "auth/invalid-email"]
          .includes(error.code)) throw wrong;
        throw error;
      }
    });
  });
}

const loading = (text) => setHtml(app, html`<p class="loading">${text}</p>`);

function route() {
  if (!state.user) return;
  leaveView();
  const [, page, id] = location.hash.split("/");
  const admin = state.user.isAdmin;
  setHtml(app, html`
    <nav>
      <div class="brand-block">
        <a class="brand" href="#/">الجمعية</a>
        ${credit()}
      </div>
      <div class="tabs">
      <a href="#/" ${!page && html`aria-current="page"`}>الرئيسية</a>
      <a href="#/collections" ${page === "collections" && html`aria-current="page"`}>التحصيل</a>
      ${admin && html`<a href="#/users" ${page === "users" && html`aria-current="page"`}>المستخدمون</a>`}
      <a href="#/settings" ${page === "settings" && html`aria-current="page"`}>الإعدادات</a>
      </div>
      <button type="button" class="logout" data-logout>خروج</button>
    </nav>
    <main><p class="loading">جارٍ تحميل البيانات…</p></main>`);
  app.querySelector("[data-logout]").addEventListener("click", () => signOut(auth));
  if (state.ready) show(page, id);
  window.scrollTo(0, 0);
}

function show(page, id) {
  const root = app.querySelector("main");
  root.replaceChildren();
  if (page === "person" && id) view = personView(root, id);
  else if (page === "users" && state.user.isAdmin) view = usersView(root);
  else if (page === "settings") view = settingsView(root);
  else if (page === "collections") view = collectionsView(root);
  else view = mainView(root);
  view.update();
}

function dataChanged() {
  if (view) view.update();
  else {
    const [, page, id] = location.hash.split("/");
    show(page, id);
  }
}

function dataError(error) {
  console.error(error);
  if (error.code === "permission-denied") {
    loginMessage = NO_ACCESS;
    signOut(auth);
  } else {
    loading("تعذّر تحميل البيانات. أعد فتح الصفحة.");
  }
}

function enter(uid, username) {
  if (state.user) return;
  state.user = { uid, username, isAdmin: uid === ADMIN_UID };
  route();
  startData(dataChanged, dataError);
}

onAuthStateChanged(auth, (account) => {
  stopProfile?.();
  stopProfile = null;
  stopData();
  state.user = null;
  if (!account) {
    loginView();
    return;
  }
  leaveView();
  loading("جارٍ التحقق من الحساب…");
  const fallbackName = account.email.split("@")[0];
  const isAdmin = account.uid === ADMIN_UID;
  // Watching the document signs a user out as soon as the admin disables them.
  stopProfile = onSnapshot(doc(db, "users", account.uid), { includeMetadataChanges: true }, (snap) => {
    if (isAdmin) return enter(account.uid, snap.data()?.username ?? fallbackName);
    if (snap.metadata.fromCache) return;
    if (snap.data()?.active !== true) {
      loginMessage = NO_ACCESS;
      signOut(auth);
    } else {
      enter(account.uid, snap.data().username);
    }
  }, dataError);
});

window.addEventListener("hashchange", route);

const offlineNote = document.querySelector("#offline");
const showConnection = () => { offlineNote.hidden = navigator.onLine; };
window.addEventListener("online", showConnection);
window.addEventListener("offline", showConnection);
showConnection();

navigator.serviceWorker?.register("sw.js").catch((error) => console.warn("Service worker:", error));
