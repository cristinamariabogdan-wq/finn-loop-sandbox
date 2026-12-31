// Aplicația merge și fără internet: fișierele proprii vin din rețea când se
// poate (ca o versiune nouă să apară imediat) și din copia locală când nu.
const CACHE = "zece-la-romana-v4";
const FILES = [
  "./",
  "index.html",
  "styles.css",
  "app.js",
  "logic.js",
  "manifest.webmanifest",
  "icon.svg",
  "data/questions.json",
  "data/lessons.json",
  "data/exam-models.json",
  "data/papers.json",
  "data/writing.json",
  "data/daily.json",
];
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      // Doar copiile acestei aplicații: pe același domeniu pot sta și altele.
      .then((keys) => Promise.all(keys.filter((key) => key.startsWith("zece-la-romana-") && key !== CACHE).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

async function keep(request, response) {
  if (response.ok) {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

async function networkFirst(request) {
  try {
    return await keep(request, await fetch(request));
  } catch (error) {
    const cached = (await caches.match(request, { ignoreSearch: true })) || (request.mode === "navigate" && (await caches.match("./")));
    if (cached) return cached;
    throw error;
  }
}

async function cacheFirst(request) {
  return (await caches.match(request)) || keep(request, await fetch(request));
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin === self.location.origin) event.respondWith(networkFirst(request));
  else if (FONT_HOSTS.includes(url.hostname)) event.respondWith(cacheFirst(request));
});
