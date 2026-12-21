/*
 * DonkeyTap: service worker della web app (T5.5). Scritto a mano, senza librerie.
 *
 * - Rubrica e schermate pubbliche (/rubrica, /p/...): prima la rete; senza
 *   connessione l'ultima versione vista. Le schermate non contengono mai
 *   password Wi-Fi né codici (arrivano solo da /api/pin, che non si salva).
 * - File statici (script, stili, loghi, sfondi, icone): dalla memoria.
 * - Editor, accesso, account, API e QR (/q): solo rete, mai in memoria.
 */
const VERSION = "dt-v1";
const PAGES = `${VERSION}-pages`;
const STATIC = `${VERSION}-static`;
const OFFLINE = "/offline";
const MAX_PAGES = 60;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(PAGES).then((cache) => cache.add(new Request(OFFLINE, { cache: "reload" }))).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

// All'uscita dell'ospite la sua rubrica non resta nel telefono.
self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "dt-signed-out") {
    event.waitUntil(caches.open(PAGES).then((cache) => cache.delete("/rubrica")));
  }
});

const isStatic = (path) =>
  path.startsWith("/_next/static/") ||
  /^\/(brand|sfondi|icons)\//.test(path) ||
  path === "/manifest.webmanifest";

const isPage = (path) => path === "/rubrica" || /^\/p\/[a-z0-9-]{1,40}(\/i\/[0-9a-f-]{36})?$/.test(path);

async function trim(cache) {
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - MAX_PAGES))) {
    if (new URL(key.url).pathname !== OFFLINE) await cache.delete(key);
  }
}

async function networkFirst(request, path) {
  const cache = await caches.open(PAGES);
  try {
    const response = await fetch(request);
    if (response.ok && !response.redirected && response.type === "basic") {
      await cache.put(path, response.clone());
      void trim(cache);
    }
    return response;
  } catch {
    return (await cache.match(path)) || (await cache.match(OFFLINE)) || Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok && response.type === "basic") await cache.put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  const path = url.pathname;

  if (isStatic(path)) {
    event.respondWith(cacheFirst(request));
    return;
  }
  // Solo la pagina intera (non i dati RSC della navigazione interna).
  if (request.mode === "navigate") {
    if (isPage(path)) {
      event.respondWith(networkFirst(request, path));
    } else {
      event.respondWith(
        fetch(request).catch(async () => (await caches.match(OFFLINE)) || Response.error()),
      );
    }
  }
});
