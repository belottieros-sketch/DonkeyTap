/**
 * Lingue dell'interfaccia e dei contenuti (CLAUDE.md: es, en, it, de, ru).
 * La lingua predefinita dell'app è lo spagnolo; ogni profilo ha la sua.
 */
export const LOCALES = ["es", "en", "it", "de", "ru"] as const;
export type Locale = (typeof LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "es";

/** Cookie tecnico con la lingua scelta dal visitatore (nessuna profilazione). */
export const LOCALE_COOKIE = "dt_lang";
/**
 * Lingua dell'editor, separata da quella scelta sulle pagine pubbliche: chi
 * prova una pagina in inglese non si ritrova l'editor in inglese.
 */
export const EDITOR_LOCALE_COOKIE = "dt_ui";

/** Nome di ogni lingua scritto nella lingua stessa, per il selettore. */
export const LOCALE_NAMES: Record<Locale, string> = {
  es: "Español",
  en: "English",
  it: "Italiano",
  de: "Deutsch",
  ru: "Русский",
};

export function isLocale(value: unknown): value is Locale {
  return typeof value === "string" && (LOCALES as readonly string[]).includes(value);
}

/**
 * Lingue preferite dall'intestazione Accept-Language, in ordine di peso.
 * "de-CH,de;q=0.9,en;q=0.8" → ["de", "en"].
 */
export function parseAcceptLanguage(header: string | null | undefined): Locale[] {
  if (!header) return [];
  const entries = header
    .split(",")
    .map((part, index) => {
      const [tag = "", ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const weight = q ? Number.parseFloat(q.slice(2)) : 1;
      return { lang: tag.toLowerCase().split("-")[0] ?? "", weight, index };
    })
    .filter((e) => e.lang && Number.isFinite(e.weight) && e.weight > 0)
    .sort((a, b) => b.weight - a.weight || a.index - b.index);

  const result: Locale[] = [];
  for (const { lang } of entries) {
    if (isLocale(lang) && !result.includes(lang)) result.push(lang);
  }
  return result;
}

/**
 * Lingua dell'interfaccia per il visitatore. Ordine:
 * 1. scelta esplicita nell'indirizzo (?lang=ru);
 * 2. cookie tecnico della scelta precedente;
 * 3. lingue del browser;
 * 4. lingua predefinita del profilo, poi quella dell'app.
 */
export function pickLocale(input: {
  query?: string | string[] | null;
  cookie?: string | null;
  acceptLanguage?: string | null;
  fallback?: string | null;
}): Locale {
  const query = Array.isArray(input.query) ? input.query[0] : input.query;
  if (isLocale(query)) return query;
  if (isLocale(input.cookie)) return input.cookie;
  const fromBrowser = parseAcceptLanguage(input.acceptLanguage)[0];
  if (fromBrowser) return fromBrowser;
  if (isLocale(input.fallback)) return input.fallback;
  return DEFAULT_LOCALE;
}

/** Testo salvato per lingua: {"es": "...", "en": "..."}. */
export type LocalizedText = Partial<Record<Locale, string>>;

/**
 * Testo di un contenuto nella lingua del visitatore; se manca, nella lingua
 * predefinita del profilo; se manca anche quella, nella prima disponibile.
 */
export function localized(
  text: LocalizedText | null | undefined,
  locale: Locale,
  fallback: Locale,
): { text: string; lang: Locale } | null {
  if (!text) return null;
  const direct = text[locale];
  if (direct) return { text: direct, lang: locale };
  const def = text[fallback];
  if (def) return { text: def, lang: fallback };
  for (const lang of LOCALES) {
    const value = text[lang];
    if (value) return { text: value, lang };
  }
  return null;
}
