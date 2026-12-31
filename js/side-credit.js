// The developer credit: a small tab on the left edge that slides out a strip.
// It lives outside #app, so it is the same on every screen and never moves the content.

const STYLE = `
.side-credit-tab { position: fixed; left: 0; top: calc(50% + var(--credit-shift, 0px)); z-index: 6; width: 24px; height: 48px; margin-top: -24px; padding: 0; border: 0; background: none; cursor: pointer; }
/* The visible part stays in the page margin; the rest of the tap area is invisible. */
.side-credit-tab span { position: absolute; left: 0; top: 0; display: grid; place-items: center; width: 14px; height: 48px; border-radius: 0 8px 8px 0; background: rgb(92 126 156 / .7); border: 1px solid rgb(255 255 255 / .55); border-left: 0; color: #fff; }
.side-credit-tab[aria-expanded="true"] span { background: var(--ink); }
.side-credit { position: fixed; left: 20px; top: calc(50% + var(--credit-shift, 0px)); z-index: 6; display: flex; flex-direction: column; gap: .15rem; max-width: calc(100vw - 32px); padding: .6rem .8rem; border: 1px solid #ffffff33; border-radius: 10px; background: var(--ink); color: #fff; font-size: .85rem; box-shadow: 0 6px 20px rgb(12 30 46 / .3); visibility: hidden; transform: translate(calc(-100% - 20px), -50%); transition: transform .18s ease-out, visibility 0s .18s; }
.side-credit.open { visibility: visible; transform: translate(0, -50%); transition: transform .18s ease-out; }
.side-credit p { margin: 0 0 .2rem; font-weight: 700; }
.side-credit a { display: flex; align-items: center; min-height: 36px; color: #dbe7f0; }
body:has(dialog[open]) :is(.side-credit, .side-credit-tab), body.typing :is(.side-credit, .side-credit-tab) { display: none; }
@media (prefers-reduced-motion: reduce) { .side-credit, .side-credit.open { transition: none; } }
`;

const MARKUP = `
<button type="button" class="side-credit-tab" aria-label="بيانات المطوّر" aria-expanded="false" aria-controls="side-credit">
  <span><svg viewBox="0 0 24 24" width="12" height="12" aria-hidden="true" fill="currentColor"><circle cx="12" cy="7" r="5"/><path d="M2 22c0-5.5 4.5-8 10-8s10 2.5 10 8z"/></svg></span>
</button>
<div id="side-credit" class="side-credit" role="group" aria-label="بيانات المطوّر">
  <p>تصميم وتطوير: م. محمد البحيري</p>
  <a href="tel:+201020253907"><bdi dir="ltr">01020253907</bdi></a>
  <a href="https://www.linkedin.com/in/mohammed-el-behairy/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn (يفتح في نافذة جديدة)"><bdi dir="ltr">LinkedIn</bdi></a>
</div>`;

document.head.append(Object.assign(document.createElement("style"), { textContent: STYLE }));
document.body.insertAdjacentHTML("beforeend", MARKUP);

const button = document.querySelector(".side-credit-tab");
const strip = document.querySelector(".side-credit");
const isOpen = () => button.getAttribute("aria-expanded") === "true";
function setOpen(open) {
  button.setAttribute("aria-expanded", String(open));
  strip.classList.toggle("open", open); // closed means hidden, so the links cannot be focused
}

button.addEventListener("click", () => setOpen(!isOpen()));
document.addEventListener("pointerdown", (event) => {
  if (!button.contains(event.target) && !strip.contains(event.target)) setOpen(false);
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || !isOpen()) return;
  setOpen(false);
  button.focus();
});
// Changing screen: a new address, or the app replacing its whole page (sign in and out).
window.addEventListener("hashchange", () => setOpen(false));
new MutationObserver(() => setOpen(false)).observe(document.querySelector("#app"), { childList: true });

// Never sit on a control: step up or down when one scrolls or renders under the tab.
const CONTROLS = "#app :is(button, input, select, textarea, .amount), .bottom-bar, #toast.show";
let queued = false;
function dodge() {
  if (queued || isOpen()) return;
  queued = true;
  requestAnimationFrame(() => {
    queued = false;
    const boxes = [...document.querySelectorAll(CONTROLS)].map((e) => e.getBoundingClientRect())
      .filter((r) => r.width && r.left < button.offsetWidth);
    const top = window.innerHeight / 2 - button.offsetHeight / 2;
    const free = (shift) => !boxes.some((r) => r.top < top + shift + button.offsetHeight && r.bottom > top + shift);
    const shift = [0, -56, 56, -112, 112, -168, 168].find(free) ?? 0;
    document.body.style.setProperty("--credit-shift", `${shift}px`);
  });
}
window.addEventListener("scroll", dodge, { passive: true, capture: true });
window.addEventListener("resize", dodge);
new MutationObserver(dodge).observe(document.querySelector("#app"), { childList: true, subtree: true, attributes: true, attributeFilter: ["hidden", "open"] });
dodge();

// Hide while the on-screen keyboard is up: a text field focused on a touch screen,
// or the visible area clearly shorter than the window.
const TEXT_FIELD = 'textarea, input:not([type="checkbox"], [type="radio"], [type="button"], [type="submit"], [type="hidden"])';
function checkKeyboard() {
  const viewport = window.visualViewport;
  const shrunk = viewport && viewport.height * viewport.scale < window.innerHeight * 0.75;
  const typing = matchMedia("(pointer: coarse)").matches && document.activeElement?.matches(TEXT_FIELD);
  const hide = Boolean(shrunk || typing);
  document.body.classList.toggle("typing", hide);
  if (hide) setOpen(false);
}
document.addEventListener("focusin", checkKeyboard);
document.addEventListener("focusout", () => setTimeout(checkKeyboard));
window.visualViewport?.addEventListener("resize", checkKeyboard);
