// Makes the app installable and lets it open without a connection.
// Only the app's own files and the Firebase SDK are cached, never anything from the database.
const CACHE = "gam3eya-v2";
const SDK = "https://www.gstatic.com/firebasejs/13.5.1/";
const SHELL = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/style.css",
  "js/allocation.js",
  "js/app.js",
  "js/config.js",
  "js/side-credit.js",
  "js/firebase.js",
  "js/forms.js",
  "js/month.js",
  "js/person-picker.js",
  "js/rows.js",
  "js/search.js",
  "js/store.js",
  "js/totals.js",
  "js/ui.js",
  "js/util.js",
  "js/views/collections.js",
  "js/views/main.js",
  "js/views/person.js",
  "js/views/settings.js",
  "js/views/users.js",
  "fonts/plex-arabic-400.woff2",
  "fonts/plex-arabic-600.woff2",
  "fonts/plex-arabic-700.woff2",
  "fonts/plex-latin-400.woff2",
  "fonts/plex-latin-600.woff2",
  "fonts/plex-latin-700.woff2",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/maskable-512.png",
  `${SDK}firebase-app.js`,
  `${SDK}firebase-auth.js`,
  `${SDK}firebase-firestore.js`,
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE)
    .then((cache) => cache.addAll(SHELL.map((url) => new Request(url, { cache: "reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith("gam3eya-") && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

async function keep(request, response) {
  if (response.ok) await (await caches.open(CACHE)).put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  if (request.url.startsWith(SDK)) {
    // A versioned address never changes, so the cached copy is always right.
    event.respondWith(caches.match(request).then((hit) => hit ?? fetch(request).then((r) => keep(request, r))));
  } else if (new URL(request.url).origin === self.location.origin) {
    // Network first, so an update shows up at once; the cache is only for being offline.
    event.respondWith(fetch(request.url, { cache: "no-cache" })
      .then((r) => keep(request, r))
      .catch(async () => (await caches.match(request, { ignoreSearch: true })) ?? Response.error()));
  }
});
