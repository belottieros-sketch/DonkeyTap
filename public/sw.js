/*
 * DonkeyTap: service worker della web app (T5.5). Scritto a mano, senza librerie.
 *
 * - Rubrica e schermate pubbliche (/rubrica, /p/... con le loro schede): prima
 *   la rete; senza connessione l'ultima versione vista. Le schermate non contengono mai
 *   password Wi-Fi né codici (arrivano solo da /api/pin, che non si salva).
 * - File statici (script, stili, loghi, sfondi, icone): dalla memoria.
 * - Editor, accesso, account, API e QR (/q): solo rete, mai in memoria.
 * - Dentro l'app si naviga senza ricaricare (Next.js), quindi il browser non
 *   chiede le pagine intere: la pagina manda «dt-warm» con quelle da tenere
 *   (quella aperta e, nella rubrica, le pagine salvate) e i suoi file.
 */
const VERSION = "dt-v7";
// Le pagine non cambiano nome a ogni versione: un aggiornamento non deve
// svuotare la rubrica tenuta per quando manca la rete.
const PAGES = "dt-pages";
const STATIC = `${VERSION}-static`;
const OFFLINE = "/offline";
const MAX_PAGES = 300;

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(PAGES).then((cache) => cache.add(new Request(OFFLINE, { cache: "reload" }))).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const pages = await caches.open(PAGES);
      for (const key of await caches.keys()) {
        if (key === PAGES || key.startsWith(VERSION)) continue;
        // Versioni vecchie: le pagine passano nella memoria nuova, il resto si butta.
        if (key.endsWith("-pages")) {
          const old = await caches.open(key);
          for (const request of await old.keys()) {
            const path = new URL(request.url).pathname;
            if (path === OFFLINE || (await pages.match(path))) continue;
            const response = await old.match(request);
            if (response) await pages.put(path, response);
          }
        }
        await caches.delete(key);
      }
      await self.clients.claim();
    })(),
  );
});

const MAX_WARM = 30;

/** Mette in memoria una pagina e i file statici che cita (stili, script, sfondi). */
async function warmPage(path, withPanels = true) {
  try {
    const response = await fetch(path, { credentials: "same-origin" });
    if (!response.ok || response.redirected || response.type !== "basic") return;
    const cache = await caches.open(PAGES);
    await cache.put(path, response.clone());
    const html = await response.text();
    const assets = new Set(html.match(/\/(?:_next\/static|sfondi|brand|icons)\/[^"'()\s\\]+/g) || []);
    await warmAssets([...assets]);
    // Dalla schermata, anche le sue schede (orari, uffici, menù…): sono altre pagine.
    if (withPanels && isScreen(path)) {
      const panels = new Set(html.match(new RegExp(`${path}/i/[0-9a-f-]{36}`, "g")) || []);
      for (const panel of [...panels].slice(0, 40)) await warmPage(panel, false);
    }
  } catch {}
}

async function warmAssets(paths) {
  const cache = await caches.open(STATIC);
  await Promise.all(
    paths.filter(isStatic).slice(0, 120).map(async (path) => {
      try {
        if (await cache.match(path)) return;
        const response = await fetch(path);
        if (response.ok && response.type === "basic") await cache.put(path, response);
      } catch {}
    }),
  );
}

self.addEventListener("message", (event) => {
  const data = event.data;
  if (!data || data.type !== "dt-warm") return;
  const pages = (Array.isArray(data.pages) ? data.pages : []).filter((p) => typeof p === "string" && isPage(p));
  const assets = (Array.isArray(data.assets) ? data.assets : []).filter((p) => typeof p === "string");
  event.waitUntil(
    (async () => {
      await warmAssets(assets);
      for (const path of [...new Set(pages)].slice(0, MAX_WARM)) await warmPage(path);
      await trim(await caches.open(PAGES));
    })(),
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

// Schermate su donkeytap.com/{nome} (fase A): i primi pezzi che sono pagine del sito
// restano fuori (stesso elenco di SITE_SEGMENTS in src/lib/paths.ts).
const SITE = new Set(["accedi", "account", "api", "app", "auth", "contratto", "cookie", "crea", "entra", "offline", "p", "privacy", "q", "riscatta", "rubrica", "prezzi", "ristoranti", "case-vacanza", "generatore-qr", "domande", "contatti", "aviso-legal", "es", "it", "de", "ru", "prices", "restaurants", "holiday-rentals", "qr-code-generator", "faq", "contact", "legal-notice", "free-licence", "town-halls", "businesses", "professionals", "hotels", "custom-software"]);
const isScreen = (path) => /^\/[a-z0-9-]{3,40}$/.test(path) && !SITE.has(path.slice(1));
const isPage = (path) => {
  if (path === "/rubrica") return true;
  const m = /^\/([a-z0-9-]{3,40})(\/i\/[0-9a-f-]{36})?$/.exec(path);
  return Boolean(m && !SITE.has(m[1]));
};

async function trim(cache) {
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - MAX_PAGES))) {
    if (new URL(key.url).pathname !== OFFLINE) await cache.delete(key);
  }
}

async function networkFirst(request, path, plain) {
  const cache = await caches.open(PAGES);
  try {
    const response = await fetch(request);
    // Si conserva solo l'indirizzo senza parametri (es. non /rubrica?salva=…).
    if (plain && response.ok && !response.redirected && response.type === "basic") {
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
      event.respondWith(networkFirst(request, path, url.search === ""));
    } else {
      event.respondWith(
        fetch(request).catch(async () => (await caches.match(OFFLINE)) || Response.error()),
      );
    }
  }
});
