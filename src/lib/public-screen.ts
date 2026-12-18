import { cacheLife, cacheTag } from "next/cache";
import { z } from "zod";

import type { Locale, LocalizedText } from "@/lib/i18n/config";
import { isLocale } from "@/lib/i18n/config";
import type { OpeningHours } from "@/lib/hours";
import { publicEnv } from "@/lib/env";
import { createPublicClient } from "@/lib/supabase/public-client";
import type { TileShape } from "@/lib/theme/screen-theme";
import { contactHref, isAllowedHref, isTileType, tileConfigSchemas, type TileConfig } from "@/lib/tiles/links";

/**
 * Lettura della schermata pubblica tramite public.get_public_screen: i
 * visitatori non leggono mai le tabelle, solo i campi pubblici dei profili
 * pubblicati.
 */

const localizedText = z.record(z.string(), z.string()).transform((value) => {
  const out: LocalizedText = {};
  for (const [lang, text] of Object.entries(value)) if (isLocale(lang) && text) out[lang] = text;
  return out;
});

const locale = z.string().refine(isLocale).transform((v) => v as Locale);

/** Logo di un servizio esterno (tabella link_services). */
const rawService = z.object({
  key: z.string(),
  name: z.string(),
  // Null: marchio senza file ufficiale, si mostra l'icona nostra.
  icon: z.string().regex(/^\/brand\/[a-z0-9-]{1,60}\.(svg|png|webp)$/).nullable(),
  icon_dark: z.string().regex(/^\/brand\/[a-z0-9-]{1,60}\.(svg|png|webp)$/).nullable(),
  // Stessa regola del database (is_tile_background): il valore va in uno stile.
  background: z
    .string()
    .regex(/^(#[0-9a-f]{6}|(linear|radial)-gradient\([a-z0-9#%., ()-]{1,250}\))$/)
    .refine((v) => !/url|expression|var\(/i.test(v)),
  night: z.enum(["keep", "glass"]),
  scale: z.number().min(0.3).max(1),
});

const rawTile = z.object({
  id: z.string().uuid(),
  type: z.string(),
  label: localizedText,
  icon: z.string(),
  color: z.string().regex(/^#[0-9a-f]{6}$/).nullable(),
  config: z.unknown(),
  in_action_bar: z.boolean(),
  service: rawService.nullable().optional(),
});

const okSchema = z.object({
  status: z.literal("ok"),
  // Marchio DonkeyTap: falso solo con il modulo "Senza marchio" attivo.
  branding: z.boolean().optional().default(true),
  profile: z.object({
    slug: z.string(),
    type: z.string(),
    category: z.string().nullable(),
    name: localizedText,
    tagline: localizedText,
    // Percorso del logo nello Storage (bucket logos): {profilo}/{nome}.{webp|png|jpg}.
    logo: z
      .string()
      .regex(/^[0-9a-f-]{36}\/[a-z0-9-]{1,40}\.(webp|png|jpg)$/)
      .nullable()
      .optional()
      .catch(null),
    theme: z.object({
      key: z.string(),
      accent: z.string().regex(/^#[0-9a-f]{6}$/),
      tile_shape: z.enum(["rounded", "circle", "square"]),
    }),
    background: z
      .object({
        key: z.string(),
        image: z.string().regex(/^\/sfondi\/[a-z0-9-]{1,60}\.(webp|png|svg)$/),
        tone: z.enum(["light", "dark"]),
      })
      .nullable()
      .optional(),
    default_language: locale,
    languages: z.array(z.string()).transform((l) => l.filter(isLocale)),
    opening_hours: z.record(z.string(), z.array(z.tuple([z.string(), z.string()]))).nullable(),
    timezone: z.string(),
    verified: z.boolean(),
    founder: z.boolean(),
    // Barra scelta dal titolare: Salva e Condividi si possono togliere.
    bar: z.object({ save: z.boolean(), share: z.boolean() }).optional().default({ save: true, share: true }),
    // G1: vetrina del titolare, se la casa ne ha una pubblicata.
    showcase: z.object({ slug: z.string().regex(/^[a-z0-9-]{1,40}$/), name: localizedText }).nullable().optional(),
  }),
  screen: z.object({
    id: z.string().uuid(),
    notice: localizedText.nullable(),
    noindex: z.boolean(),
  }),
  tiles: z.array(rawTile),
});

const responseSchema = z.discriminatedUnion("status", [
  okSchema,
  z.object({ status: z.literal("moved"), slug: z.string() }),
  z.object({ status: z.literal("suspended") }),
  z.object({ status: z.literal("not_found") }),
]);

/** Azione di un'icona, già risolta in un indirizzo ammesso. */
export type TileAction =
  | { kind: "external"; href: string }
  | { kind: "panel"; body: LocalizedText; buttons: PanelButton[] }
  | { kind: "wifi"; ssid: string; password: string; security: "WPA" | "WEP" | "nopass" }
  | { kind: "file"; href: string };

/** Pulsante sotto il testo di una scheda (Prenota, Come arrivare…). */
export type PanelButton = { label: LocalizedText; href: string };

export type TileService = {
  key: string;
  name: string;
  icon: string | null;
  iconDark: string | null;
  background: string;
  night: "keep" | "glass";
  scale: number;
};

export type PublicTile = {
  id: string;
  type: "link" | "contact" | "panel" | "wifi" | "file";
  label: LocalizedText;
  icon: string;
  color: string | null;
  inActionBar: boolean;
  /** Logo del servizio, se l'icona è collegata a uno (Instagram, Google Maps…). */
  service: TileService | null;
  contactKind: TileConfig<"contact">["kind"] | null;
  action: TileAction;
};

export type PublicProfile = {
  slug: string;
  type: string;
  name: LocalizedText;
  tagline: LocalizedText;
  /** Percorso del logo nello Storage; l'indirizzo lo compone logoUrl(). */
  logo: string | null;
  accent: string;
  tileShape: TileShape;
  /** Sfondo della raccolta DonkeyTap; null: gradiente del colore del tema. */
  background: { image: string; tone: "light" | "dark" } | null;
  defaultLanguage: Locale;
  languages: Locale[];
  openingHours: OpeningHours | null;
  timezone: string;
  verified: boolean;
  /** Azioni fisse della barra scelte dal titolare. */
  bar: { save: boolean; share: boolean };
  /** Vetrina del titolare (G1): "di {nome}", porta a /p/{slug}. */
  showcase: { slug: string; name: LocalizedText } | null;
};

export type PublicScreen =
  | {
      status: "ok";
      /** Mostrare il marchio DonkeyTap (versione gratuita). */
      branding: boolean;
      profile: PublicProfile;
      screen: { id: string; notice: LocalizedText | null; noindex: boolean };
      tiles: PublicTile[];
    }
  | { status: "moved"; slug: string }
  | { status: "suspended" }
  | { status: "not_found" };

/** Converte un'icona grezza; restituisce null se tipo o configurazione non sono ammessi. */
export function toPublicTile(raw: z.infer<typeof rawTile>): PublicTile | null {
  if (!isTileType(raw.type)) return null;
  const base = {
    id: raw.id,
    label: raw.label,
    icon: raw.icon,
    color: raw.color,
    inActionBar: raw.in_action_bar,
    service: raw.service
      ? {
          key: raw.service.key,
          name: raw.service.name,
          icon: raw.service.icon,
          iconDark: raw.service.icon_dark,
          background: raw.service.background,
          night: raw.service.night,
          scale: raw.service.scale,
        }
      : null,
  };

  switch (raw.type) {
    case "link": {
      const config = tileConfigSchemas.link.safeParse(raw.config);
      if (!config.success) return null;
      return { ...base, type: "link", contactKind: null, inActionBar: false, action: { kind: "external", href: config.data.url } };
    }
    case "contact": {
      const config = tileConfigSchemas.contact.safeParse(raw.config);
      if (!config.success) return null;
      const href = contactHref(config.data);
      if (!isAllowedHref(href)) return null;
      return { ...base, type: "contact", contactKind: config.data.kind, action: { kind: "external", href } };
    }
    case "panel": {
      const config = tileConfigSchemas.panel.safeParse(raw.config);
      if (!config.success) return null;
      const body = localizedText.parse(config.data.body);
      const buttons = (config.data.buttons ?? []).map((b) => ({ label: localizedText.parse(b.label), href: b.href }));
      return { ...base, type: "panel", contactKind: null, inActionBar: false, action: { kind: "panel", body, buttons } };
    }
    case "wifi": {
      const config = tileConfigSchemas.wifi.safeParse(raw.config);
      if (!config.success) return null;
      const { ssid, password, security } = config.data;
      return { ...base, type: "wifi", contactKind: null, inActionBar: false, action: { kind: "wifi", ssid, password, security } };
    }
    case "file": {
      const config = tileConfigSchemas.file.safeParse(raw.config);
      if (!config.success) return null;
      return { ...base, type: "file", contactKind: null, inActionBar: false, action: { kind: "file", href: config.data.url } };
    }
  }
}

export function parsePublicScreen(data: unknown): PublicScreen {
  const parsed = responseSchema.safeParse(data);
  if (!parsed.success) {
    console.error("Risposta di get_public_screen non valida", parsed.error.issues);
    return { status: "not_found" };
  }
  const value = parsed.data;
  if (value.status !== "ok") return value;

  const { profile, screen } = value;
  return {
    status: "ok",
    branding: value.branding,
    profile: {
      slug: profile.slug,
      type: profile.type,
      name: profile.name,
      tagline: profile.tagline,
      logo: profile.logo ?? null,
      accent: profile.theme.accent,
      tileShape: profile.theme.tile_shape,
      background: profile.background ? { image: profile.background.image, tone: profile.background.tone } : null,
      defaultLanguage: profile.default_language,
      languages: profile.languages.length ? profile.languages : [profile.default_language],
      openingHours: profile.opening_hours as OpeningHours | null,
      timezone: profile.timezone,
      verified: profile.verified,
      bar: profile.bar,
      showcase: profile.showcase ?? null,
    },
    screen,
    tiles: value.tiles.map(toPublicTile).filter((t): t is PublicTile => t !== null),
  };
}

/**
 * Schermata pubblica di un profilo pubblicato. In cache per pochi minuti;
 * l'editor la aggiorna subito con updateTag(`profile:{slug}`).
 */
export async function getPublicScreen(slug: string): Promise<PublicScreen> {
  "use cache";
  cacheLife("minutes");
  cacheTag(`profile:${slug}`);

  const normalized = slug.toLowerCase();
  if (!/^[a-z0-9-]{1,40}$/.test(normalized)) return { status: "not_found" };

  const { data, error } = await createPublicClient().rpc("get_public_screen", { p_slug: normalized });
  if (error) throw new Error(`Lettura della schermata non riuscita: ${error.message}`);
  return parsePublicScreen(data);
}

/** Indirizzo pubblico di un logo caricato dal titolare (bucket logos). */
export function logoUrl(path: string | null): string | null {
  if (!path) return null;
  return `${publicEnv().NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/logos/${path}`;
}
