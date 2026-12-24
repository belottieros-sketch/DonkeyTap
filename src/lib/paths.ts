import { SITE_ROOT_SEGMENTS } from "@/lib/site/routes";

/**
 * Indirizzi delle schermate pubbliche (fase A, docs/PIANO-SITO.md):
 * donkeytap.com/{nome}. Il vecchio /p/{nome} porta qui (proxy) e resta valido
 * nei link salvati nel database (pulsanti, icone che aprono un'altra pagina).
 */

/** Primi pezzi di indirizzo che sono pagine del sito, mai schermate. Tenere allineato con src/app e public/sw.js. */
export const SITE_SEGMENTS = new Set([
  "accedi", "account", "api", "app", "auth", "contratto", "cookie", "crea", "entra",
  "offline", "p", "privacy", "q", "riscatta", "rubrica", "manifest.webmanifest", "sw.js",
  "prezzi", "ristoranti", "case-vacanza", "generatore-qr", "domande", "contatti", "aviso-legal",
  ...SITE_ROOT_SEGMENTS,
  "brand", "icons", "sfondi", "modelli", "favicon.ico", "robots.txt", "sitemap.xml",
]);

/** Indirizzo pubblico della schermata (o di una sua scheda). */
export function screenPath(slug: string, tile?: string | null): string {
  return tile ? `/${slug}/i/${tile}` : `/${slug}`;
}

/** /p/{nome}… (link salvati prima della fase A) → /{nome}…; gli altri restano com'erano. */
export function shortPath(href: string): string {
  return /^\/p\/[a-z0-9-]/.test(href) ? href.slice(2) : href;
}

/** È un collegamento a un'altra schermata DonkeyTap (vecchio o nuovo indirizzo)? */
export function isScreenHref(href: string): boolean {
  if (/^\/p\/[a-z0-9-]{1,40}(\/|$)/.test(href)) return true;
  const first = /^\/([a-z0-9-]{3,40})(?:\/|$|\?)/.exec(href)?.[1];
  return Boolean(first && !SITE_SEGMENTS.has(first));
}

/** La pagina mostra una schermata pubblica (non l'anteprima dell'editor)? */
export function isPublicScreenBase(basePath: string): boolean {
  return basePath.startsWith("/") && !basePath.startsWith("/app/");
}
