// A searchable replacement for the person dropdown: type to filter, then tap or press Enter.
import { html, setHtml } from "./ui.js";
import { searchPeople } from "./search.js";

export const personPicker = (selected) => html`
  <div class="picker">
    <label>الشخص
      <input name="personSearch" role="combobox" aria-expanded="false" aria-controls="person-options"
        aria-autocomplete="list" autocomplete="off" placeholder="اكتب للبحث بالاسم" value="${selected?.name ?? ""}">
    </label>
    <input type="hidden" name="personId" value="${selected?.id ?? ""}">
    <ul id="person-options" role="listbox" aria-label="الأشخاص" hidden></ul>
    <p class="muted no-results" role="status" hidden>لا توجد نتائج</p>
  </div>`;

export function bindPersonPicker(form, people, onChange) {
  const input = form.elements.personSearch;
  const chosen = form.elements.personId;
  const list = form.querySelector("#person-options");
  const none = form.querySelector(".no-results");
  let matches = [];
  let active = -1;

  function highlight(index) {
    active = index;
    [...list.children].forEach((li, i) => li.classList.toggle("active", i === index));
    const item = list.children[index];
    if (item) {
      input.setAttribute("aria-activedescendant", item.id);
      item.scrollIntoView({ block: "nearest" });
    } else input.removeAttribute("aria-activedescendant");
  }

  function close() {
    list.hidden = true;
    none.hidden = true;
    input.setAttribute("aria-expanded", "false");
    input.removeAttribute("aria-activedescendant");
  }

  // With a person already chosen, opening the list shows everyone.
  function open(query = chosen.value ? "" : input.value) {
    matches = searchPeople(people(), query);
    setHtml(list, matches.map((p, i) => html`
      <li id="person-option-${i}" role="option" data-id="${p.id}" aria-selected="${p.id === chosen.value ? "true" : "false"}">${p.name}</li>`));
    list.hidden = matches.length === 0;
    none.hidden = matches.length > 0;
    input.setAttribute("aria-expanded", String(matches.length > 0));
    highlight(query && matches.length ? 0 : -1);
  }

  function choose(person) {
    chosen.value = person.id;
    input.value = person.name;
    close();
    onChange();
  }

  input.addEventListener("input", () => {
    chosen.value = ""; // typed text is not a selection
    open(input.value);
  });
  input.addEventListener("click", () => open());
  input.addEventListener("keydown", (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (list.hidden) return open();
      const step = event.key === "ArrowDown" ? 1 : -1;
      highlight((Math.max(active, step > 0 ? -1 : 0) + step + matches.length) % matches.length);
    } else if (event.key === "Enter" && !list.hidden && matches[active]) {
      event.preventDefault();
      choose(matches[active]);
    } else if (event.key === "Escape" && input.getAttribute("aria-expanded") === "true") {
      event.preventDefault(); // close the list, not the whole dialog
      close();
    }
  });
  // Not on blur: closing on press moves the dialog's buttons before the click can land on them.
  input.addEventListener("keydown", (event) => { if (event.key === "Tab") close(); });
  form.addEventListener("click", (event) => { if (!event.target.closest(".picker")) close(); });
  list.addEventListener("mousedown", (event) => event.preventDefault()); // keep focus on the input
  list.addEventListener("click", (event) => {
    const id = event.target.closest("[data-id]")?.dataset.id;
    const person = people().find((p) => p.id === id);
    if (person) choose(person);
  });
}
