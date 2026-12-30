// Lets the app open without internet. Always prefers the newest version when online.
// Raise this number together with VERSION in app.js: open apps compare the two to notice an update.
const CACHE = "zi-de-zi-12";
const FILES = ["./", "app.js", "logic.js", "figure.js", "charts.js", "voice.js", "share.js", "styles.css", "data/content.json", "manifest.webmanifest", "icon.svg", "icon-192.png",
  "photos/start.webp", "photos/antrenor.webp", "photos/centru.webp", "photos/spate.webp", "photos/forta.webp", "photos/vara.webp", "photos/picioare.webp", "photos/spagat.webp", "photos/umeri.webp", "photos/odihna.webp", "photos/mese.webp"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((file) => new Request(file, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("zi-de-zi-") && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  // Films are large and arrive in pieces, so they always come from the internet.
  if (event.request.method !== "GET" || event.request.headers.has("range") || event.request.url.endsWith(".mp4")) return;
  // Our own files are checked with the server each time, so old and new ones never mix.
  const ours = event.request.url.startsWith(self.registration.scope);
  event.respondWith(
    fetch(event.request, ours ? { cache: "no-cache" } : {})
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE).then((cache) => cache.put(event.request, copy)));
        }
        return response;
      })
      .catch(async () => (await caches.match(event.request, { ignoreSearch: event.request.mode === "navigate" })) ?? Response.error()),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window" }).then((open) => (open[0] ? open[0].focus() : self.clients.openWindow("./"))),
  );
});
