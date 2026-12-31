// Arabic-friendly name matching. Pure functions.
export const normalizeName = (text) => String(text)
  .normalize("NFC")
  .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "") // diacritics and tatweel
  .replace(/[أإآٱ]/g, "ا")
  .replace(/ى/g, "ي")
  .replace(/ة/g, "ه")
  .toLowerCase()
  .replace(/\s+/g, " ")
  .trim();

/** People whose name contains the query anywhere. An empty query matches everyone. */
export function searchPeople(people, query) {
  const term = normalizeName(query);
  return people.filter((p) => normalizeName(p.name).includes(term));
}
