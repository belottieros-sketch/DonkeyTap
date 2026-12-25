import type { Locale } from "@/lib/i18n/config";

/**
 * Indirizzi del sito nelle 5 lingue (fase 4, docs/PIANO-SITO.md, decisioni di
 * Eros del 2026-12-24): l'inglese sta alla radice (donkeytap.com/prices), le
 * altre lingue sotto il loro codice con indirizzi tradotti (/es/precios). Il
 * russo usa lettere latine. Ogni indirizzo alla radice va riservato anche nel
 * database (reserved_slugs) e in SITE_SEGMENTS (src/lib/paths.ts).
 */
export const SITE_LANGS = ["en", "es", "it", "de", "ru"] as const satisfies readonly Locale[];
export type SiteLang = (typeof SITE_LANGS)[number];

/** Lingua alla radice e x-default per Google. */
export const BASE_LANG: SiteLang = "en";

export const SITE_PAGES = ["home", "prices", "restaurants", "rentals", "qr", "faq", "contact", "legal", "licence", "towns", "businesses", "people", "hotels", "custom"] as const;
export type SitePage = (typeof SITE_PAGES)[number];

const SLUGS: Record<SitePage, Record<SiteLang, string>> = {
  home: { en: "", es: "", it: "", de: "", ru: "" },
  prices: { en: "prices", es: "precios", it: "prezzi", de: "preise", ru: "ceny" },
  restaurants: { en: "restaurants", es: "restaurantes", it: "ristoranti", de: "restaurants", ru: "restorany" },
  rentals: { en: "holiday-rentals", es: "alquiler-vacacional", it: "case-vacanza", de: "ferienwohnungen", ru: "arenda" },
  qr: { en: "qr-code-generator", es: "generador-qr", it: "generatore-qr", de: "qr-code-generator", ru: "qr-generator" },
  faq: { en: "faq", es: "preguntas", it: "domande", de: "fragen", ru: "voprosy" },
  contact: { en: "contact", es: "contacto", it: "contatti", de: "kontakt", ru: "kontakty" },
  towns: { en: "town-halls", es: "ayuntamientos", it: "comuni", de: "gemeinden", ru: "munitsipalitety" },
  businesses: { en: "businesses", es: "empresas", it: "aziende", de: "unternehmen", ru: "kompanii" },
  people: { en: "professionals", es: "profesionales", it: "professionisti", de: "freiberufler", ru: "spetsialisty" },
  hotels: { en: "hotels", es: "hoteles", it: "hotel", de: "hotels", ru: "oteli" },
  custom: { en: "custom-software", es: "software-a-medida", it: "software-su-misura", de: "individuelle-software", ru: "razrabotka-na-zakaz" },
  licence: { en: "free-licence", es: "licencia-gratis", it: "licenza-gratuita", de: "gratis-lizenz", ru: "besplatnaya-litsenziya" },
  legal: { en: "legal-notice", es: "aviso-legal", it: "note-legali", de: "impressum", ru: "pravovaya-informaciya" },
};

/** Indirizzo di una pagina del sito in una lingua: sitePath("es", "prices") → "/es/precios". */
export function sitePath(lang: SiteLang, page: SitePage): string {
  const prefix = lang === BASE_LANG ? "" : `/${lang}`;
  const slug = SLUGS[page][lang];
  return slug ? `${prefix}/${slug}` : prefix || "/";
}

/** La stessa pagina in tutte le lingue (per hreflang, sitemap e selettore). */
export function siteAlternates(page: SitePage): Record<SiteLang, string> {
  return Object.fromEntries(SITE_LANGS.map((lang) => [lang, sitePath(lang, page)])) as Record<SiteLang, string>;
}

/** Primi segmenti occupati dal sito alla radice: codici lingua e pagine inglesi. */
export const SITE_ROOT_SEGMENTS: readonly string[] = [
  ...SITE_LANGS.filter((lang) => lang !== BASE_LANG),
  ...SITE_PAGES.map((page) => SLUGS[page][BASE_LANG]).filter(Boolean),
];

/**
 * Indirizzi italiani della fase 3 (online dal 2026-12-24): portano per sempre
 * alla pagina italiana nuova, così i link già condivisi non si rompono.
 */
export const OLD_SITE_PATHS: Record<string, string> = {
  "/prezzi": sitePath("it", "prices"),
  "/ristoranti": sitePath("it", "restaurants"),
  "/case-vacanza": sitePath("it", "rentals"),
  "/generatore-qr": sitePath("it", "qr"),
  "/domande": sitePath("it", "faq"),
  "/contatti": sitePath("it", "contact"),
  "/aviso-legal": sitePath("es", "legal"),
};
