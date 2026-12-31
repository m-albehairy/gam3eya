import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const sw = read("sw.js");

test("every app file is available offline", () => {
  const files = ["js", "js/views", "css", "fonts", "icons"].flatMap((dir) =>
    readdirSync(new URL(`../${dir}`, import.meta.url))
      .filter((name) => /\.(js|css|woff2|png)$/.test(name)).map((name) => `${dir}/${name}`));
  for (const file of [...files, "index.html", "manifest.webmanifest"]) assert.ok(sw.includes(`"${file}"`), file);
});

test("the offline list uses the same Firebase version as the app", () => {
  const version = /firebasejs\/([\d.]+)\//;
  assert.equal(sw.match(version)[1], read("js/firebase.js").match(version)[1]);
});

test("manifest icons exist", () => {
  for (const icon of JSON.parse(read("manifest.webmanifest")).icons) {
    assert.ok(existsSync(new URL(`../${icon.src}`, import.meta.url)), icon.src);
  }
});
