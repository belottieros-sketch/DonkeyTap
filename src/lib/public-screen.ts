import { cacheLife, cacheTag } from "next/cache";
import { z } from "zod";

import type { Locale, LocalizedText } from "@/lib/i18n/config";
import { isLocale } from "@/lib/i18n/config";
import type { OpeningHours } from "@/lib/hours";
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

const rawTile = z.object({
  id: z.string().uuid(),
  type: z.string(),
  label: localizedText,
  icon: z.string(),
  color: z.string().regex(/^#[0-9a-f]{6}$/).nullable(),
  config: z.unknown(),
  in_action_bar: z.boolean(),
});

const okSchema = z.object({
  status: z.literal("ok"),
  profile: z.object({
    slug: z.string(),
    type: z.string(),
    category: z.string().nullable(),
    name: localizedText,
    tagline: localizedText,
    logo_url: z.string().nullable(),
    cover_url: z.string().nullable(),
    theme: z.object({
      key: z.string(),
      accent: z.string().regex(/^#[0-9a-f]{6}$/),
      tile_shape: z.enum(["rounded", "circle", "square"]),
    }),
    default_language: locale,
    languages: z.array(z.string()).transform((l) => l.filter(isLocale)),
    opening_hours: z.record(z.string(), z.array(z.tuple([z.string(), z.string()]))).nullable(),
    timezone: z.string(),
    verified: z.boolean(),
    founder: z.boolean(),
  }),
  screen: z.object({
    id: z.string().uuid(),
    audience: z.enum(["default", "direct_guest"]),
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
  | { kind: "panel"; body: LocalizedText }
  | { kind: "file"; href: string };

export type PublicTile = {
  id: string;
  type: "link" | "contact" | "panel" | "file";
  label: LocalizedText;
  icon: string;
  color: string | null;
  inActionBar: boolean;
  contactKind: TileConfig<"contact">["kind"] | null;
  action: TileAction;
};

export type PublicProfile = {
  slug: string;
  type: string;
  name: LocalizedText;
  tagline: LocalizedText;
  accent: string;
  tileShape: TileShape;
  defaultLanguage: Locale;
  languages: Locale[];
  openingHours: OpeningHours | null;
  timezone: string;
  verified: boolean;
};

export type PublicScreen =
  | {
      status: "ok";
      profile: PublicProfile;
      screen: { id: string; audience: "default" | "direct_guest"; notice: LocalizedText | null; noindex: boolean };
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
      return { ...base, type: "panel", contactKind: null, inActionBar: false, action: { kind: "panel", body } };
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
    profile: {
      slug: profile.slug,
      type: profile.type,
      name: profile.name,
      tagline: profile.tagline,
      accent: profile.theme.accent,
      tileShape: profile.theme.tile_shape,
      defaultLanguage: profile.default_language,
      languages: profile.languages.length ? profile.languages : [profile.default_language],
      openingHours: profile.opening_hours as OpeningHours | null,
      timezone: profile.timezone,
      verified: profile.verified,
    },
    screen,
    tiles: value.tiles.map(toPublicTile).filter((t): t is PublicTile => t !== null),
  };
}

/**
 * Schermata pubblica di un profilo. Senza token: la schermata predefinita;
 * con token: la schermata che quel token apre (es. Ospiti diretti).
 * In cache per pochi minuti; in T2 l'editor la aggiorna con il tag del profilo.
 */
export async function getPublicScreen(slug: string, token: string | null): Promise<PublicScreen> {
  "use cache";
  cacheLife("minutes");
  cacheTag(`profile:${slug}`);

  const normalized = slug.toLowerCase();
  if (!/^[a-z0-9-]{1,40}$/.test(normalized) || (token !== null && !/^[A-Za-z0-9_-]{1,64}$/.test(token))) {
    return { status: "not_found" };
  }

  const { data, error } = await createPublicClient().rpc("get_public_screen", {
    p_slug: normalized,
    p_token: token ?? undefined,
  });
  if (error) throw new Error(`Lettura della schermata non riuscita: ${error.message}`);
  return parsePublicScreen(data);
}
