import { z } from "zod";

/**
 * Contenuti incorporati (T7, L3): video, musica e prenotazioni. Solo i servizi
 * elencati e solo dai loro domini: stessa regola del database
 * (public.is_valid_embed). Il lettore si carica quando il visitatore apre
 * l'icona, mai con la schermata (pagina veloce, nessun cookie prima).
 */

export const EMBED_PROVIDERS = ["youtube", "vimeo", "spotify", "soundcloud", "tiktok", "calendly"] as const;
export type EmbedProvider = (typeof EMBED_PROVIDERS)[number];

export const EMBED_NAMES: Record<EmbedProvider, string> = {
  youtube: "YouTube",
  vimeo: "Vimeo",
  spotify: "Spotify",
  soundcloud: "SoundCloud",
  tiktok: "TikTok",
  calendly: "Calendly",
};

const SAFE = /^[^\s<>"]{1,500}$/;
const PATTERNS: Record<EmbedProvider, RegExp[]> = {
  youtube: [
    /^https:\/\/((www|m)\.)?youtube\.com\/(watch\?v=([A-Za-z0-9_-]{11})|shorts\/([A-Za-z0-9_-]{11})|live\/([A-Za-z0-9_-]{11}))/,
    /^https:\/\/youtu\.be\/([A-Za-z0-9_-]{11})/,
  ],
  vimeo: [/^https:\/\/(www\.)?vimeo\.com\/([0-9]{1,12})/],
  spotify: [/^https:\/\/open\.spotify\.com\/(intl-[a-z-]{2,8}\/)?(track|album|playlist|episode|show|artist)\/([A-Za-z0-9]{10,40})/],
  soundcloud: [/^https:\/\/(www\.|m\.)?soundcloud\.com\/[A-Za-z0-9_-]{1,80}(\/[A-Za-z0-9_-]{1,120}){0,2}\/?$/],
  tiktok: [/^https:\/\/(www\.)?tiktok\.com\/@[A-Za-z0-9_.]{1,30}\/video\/([0-9]{5,25})/],
  calendly: [/^https:\/\/calendly\.com\/[A-Za-z0-9_-]{1,80}(\/[A-Za-z0-9_-]{1,80})?\/?(\?.*)?$/],
};

export function isEmbedProvider(value: string): value is EmbedProvider {
  return (EMBED_PROVIDERS as readonly string[]).includes(value);
}

export function isValidEmbed(provider: string, url: string): boolean {
  return isEmbedProvider(provider) && SAFE.test(url) && PATTERNS[provider].some((re) => re.test(url));
}

/** Servizio di un indirizzo incollato, per l'editor (e l'import da Linktree). */
export function detectEmbedProvider(url: string): EmbedProvider | null {
  return EMBED_PROVIDERS.find((p) => isValidEmbed(p, url)) ?? null;
}

export const embedConfigSchema = z
  .object({ provider: z.enum(EMBED_PROVIDERS), url: z.string() })
  .strict()
  .refine((c) => isValidEmbed(c.provider, c.url), "Indirizzo non ammesso per questo servizio");

/** Forma del lettore: video orizzontale, verticale, riga musicale o calendario. */
export type EmbedShape = "wide" | "tall" | "audio" | "calendar";

/** Indirizzo del lettore da mettere nell'iframe; null se l'indirizzo non è ammesso. */
export function embedPlayer(provider: EmbedProvider, url: string): { src: string; shape: EmbedShape } | null {
  if (!isValidEmbed(provider, url)) return null;
  const match = (i = 0) => PATTERNS[provider][i]?.exec(url);
  switch (provider) {
    case "youtube": {
      const m = match(0);
      const id = m ? (m[4] ?? m[5] ?? m[6]) : match(1)?.[1];
      return id ? { src: `https://www.youtube-nocookie.com/embed/${id}`, shape: url.includes("/shorts/") ? "tall" : "wide" } : null;
    }
    case "vimeo": {
      const id = match()?.[2];
      return id ? { src: `https://player.vimeo.com/video/${id}?dnt=1`, shape: "wide" } : null;
    }
    case "spotify": {
      const m = match();
      return m ? { src: `https://open.spotify.com/embed/${m[2]}/${m[3]}`, shape: "audio" } : null;
    }
    case "soundcloud":
      return { src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(url)}&visual=true`, shape: "audio" };
    case "tiktok": {
      const id = match()?.[2];
      return id ? { src: `https://www.tiktok.com/embed/v2/${id}`, shape: "tall" } : null;
    }
    case "calendly": {
      const base = url.split("?")[0]!.replace(/\/$/, "");
      return { src: `${base}?embed_type=Inline&hide_gdpr_banner=1`, shape: "calendar" };
    }
  }
}
