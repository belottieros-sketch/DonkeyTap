/*
 * Provenienza di chi visita il sito (fase 5, docs/PIANO-SITO.md): da dove
 * arriva (Google, Instagram, un QR stampato…) e la campagna del link
 * (?utm_campaign=…). Niente cookie e niente dati della persona: si calcola
 * nel browser all'arrivo e resta solo in memoria finché la persona naviga nel
 * sito. Puro: lo usano il browser, il server e i test. Gli stessi valori li
 * controlla il database (public.site_source, public.site_campaign).
 */

export const SITE_SOURCES = ["direct", "google", "search", "instagram", "facebook", "whatsapp", "tiktok", "qr", "other"] as const;
export type SiteSource = (typeof SITE_SOURCES)[number];
export type SiteOrigin = { source: SiteSource; campaign: string };

export function isSiteSource(value: unknown): value is SiteSource {
  return typeof value === "string" && (SITE_SOURCES as readonly string[]).includes(value);
}

/** Campagna ripulita: minuscole, lettere, numeri, trattini; al massimo 40 caratteri. */
export function cleanCampaign(value: unknown): string {
  if (typeof value !== "string") return "";
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 40)
    .replace(/^-+|-+$/g, "");
}

/** Valori arrivati dal browser o da un modulo: sempre una provenienza valida. */
export function readOrigin(source: unknown, campaign: unknown): SiteOrigin {
  return { source: isSiteSource(source) ? source : "direct", campaign: cleanCampaign(campaign) };
}

const SEARCH = /(^|\.)(bing|duckduckgo|yahoo|yandex|ecosia|baidu|qwant|startpage|brave|naver|seznam)\./;

function fromName(name: string): SiteSource {
  const n = name.toLowerCase();
  if (/insta|^ig$/.test(n)) return "instagram";
  if (/facebook|^fb$|^meta$/.test(n)) return "facebook";
  if (/whatsapp|^wa$/.test(n)) return "whatsapp";
  if (/tiktok/.test(n)) return "tiktok";
  if (/google/.test(n)) return "google";
  if (/^qr|qr$|volantin|flyer|poster/.test(n)) return "qr";
  if (SEARCH.test(`.${n}.`)) return "search";
  return "other";
}

function fromReferrer(referrer: string, host: string): SiteSource | null {
  let ref: URL;
  try {
    ref = new URL(referrer);
  } catch {
    return null;
  }
  const h = ref.hostname.replace(/^www\./, "");
  if (!h || h === host.replace(/^www\./, "")) return null;
  if (/(^|\.)google\./.test(h)) return "google";
  if (SEARCH.test(`.${h}`)) return "search";
  if (/(^|\.)instagram\.com$/.test(h)) return "instagram";
  if (/(^|\.)(facebook\.com|fb\.com|fb\.me|messenger\.com)$/.test(h)) return "facebook";
  if (/(^|\.)(whatsapp\.com|whatsapp\.net|wa\.me)$/.test(h)) return "whatsapp";
  if (/(^|\.)tiktok\.com$/.test(h)) return "tiktok";
  return "other";
}

/**
 * Provenienza all'arrivo: prima il nostro ?src= (passato dai pulsanti del
 * sito), poi utm_source, poi la pagina di provenienza, poi gli identificativi
 * dei clic di Google e Meta; altrimenti «diretto».
 */
export function classifyOrigin({ search, referrer, host }: { search: string; referrer: string; host: string }): SiteOrigin {
  const params = new URLSearchParams(search);
  const campaign = cleanCampaign(params.get("cmp") ?? params.get("utm_campaign") ?? "");
  const own = params.get("src");
  if (isSiteSource(own)) return { source: own, campaign };
  const utm = params.get("utm_source");
  if (utm) return { source: fromName(utm), campaign };
  const ref = referrer ? fromReferrer(referrer, host) : null;
  if (ref) return { source: ref, campaign };
  if (params.has("gclid") || params.has("gbraid") || params.has("wbraid")) return { source: "google", campaign };
  if (params.has("fbclid")) return { source: "facebook", campaign };
  return { source: "direct", campaign };
}
