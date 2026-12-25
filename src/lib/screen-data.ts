import { z } from "zod";

import type { Locale, LocalizedText } from "@/lib/i18n/config";
import { isLocale } from "@/lib/i18n/config";
import type { OpeningHours } from "@/lib/hours";
import { fillHiddenCodes, type Block } from "@/lib/tiles/blocks";
import { publicEnv } from "@/lib/env";
import type { TileShape } from "@/lib/theme/screen-theme";
import { contactHref, isAllowedHref, isTileType, tileConfigSchemas, type TileConfig } from "@/lib/tiles/links";
import { embedPlayer, type EmbedProvider, type EmbedShape } from "@/lib/tiles/embed";
import type { FormConfig } from "@/lib/tiles/form";

/**
 * Dati della schermata (risposta di get_public_screen / get_preview_screen):
 * schemi, tipi e conversione. Logica pura, usata anche nel browser
 * dall'anteprima dal vivo dell'editor. La lettura è in src/lib/public-screen.ts.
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

export const rawTile = z.object({
  id: z.string().uuid(),
  type: z.string(),
  label: localizedText,
  icon: z.string(),
  color: z.string().regex(/^#[0-9a-f]{6}$/).nullable(),
  config: z.unknown(),
  in_action_bar: z.boolean(),
  service: rawService.nullable().optional(),
  // T7: cartella (L1), evidenza (L2), avviso (L4), codice (L4), date (L5, solo anteprima).
  parent_id: z.string().uuid().nullable().optional(),
  highlight: z.enum(["pulse", "large"]).nullable().optional(),
  content_warning: z.enum(["adult", "sensitive"]).nullable().optional(),
  pin: z.boolean().optional(),
  show_from: z.string().nullable().optional(),
  show_until: z.string().nullable().optional(),
});

export type ContentWarning = "adult" | "sensitive";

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
    content_warning: z.enum(["adult", "sensitive"]).nullable().optional(),
  }),
  screen: z.object({
    id: z.string().uuid(),
    notice: localizedText.nullable(),
    noindex: z.boolean(),
    // C4: la casa ha un PIN; `locked`: password e codici tolti da questa risposta.
    pin: z.boolean().optional().default(false),
    locked: z.boolean().optional().default(false),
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
  | { kind: "panel"; body: LocalizedText; blocks: Block[]; buttons: PanelButton[] }
  /** `locked`: la password c'è ma la pagina pubblica la mostra solo dopo il PIN (C4). */
  | { kind: "wifi"; ssid: string; password: string; security: "WPA" | "WEP" | "nopass"; locked: boolean }
  | { kind: "file"; href: string }
  /** T4: menù con sezioni, piatti e allergeni; i dati li legge la scheda. */
  | { kind: "menu" }
  /** T7 (L1): cartella; le sue icone hanno `parentId`. */
  | { kind: "folder" }
  /** T7 (L3): video, musica o prenotazioni, caricati solo nella scheda. */
  | { kind: "embed"; provider: EmbedProvider; url: string; src: string; shape: EmbedShape }
  /** T7 (L4): icona con il codice; la configurazione arriva da reveal_tile(). */
  | { kind: "coded" }
  /** Icona Modulo: domande da compilare nella scheda. */
  | { kind: "form"; form: FormConfig };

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
  type: "link" | "contact" | "panel" | "wifi" | "file" | "menu" | "folder" | "embed" | "form";
  label: LocalizedText;
  icon: string;
  color: string | null;
  inActionBar: boolean;
  /** Logo del servizio, se l'icona è collegata a uno (Instagram, Google Maps…). */
  service: TileService | null;
  contactKind: TileConfig<"contact">["kind"] | null;
  action: TileAction;
  /** L1: cartella che la contiene. */
  parentId: string | null;
  /** L2: in evidenza (movimento leggero) o grande (2×2). */
  highlight: "pulse" | "large" | null;
  /** L4: avviso prima di aprirla. */
  warning: ContentWarning | null;
  /** L4: protetta da un codice (nella pagina pubblica senza configurazione). */
  coded: boolean;
  /** L5: date, solo nell'anteprima dell'editor. */
  schedule: { from: string | null; until: string | null } | null;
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
  /** Vetrina del titolare (G1): "di {nome}", porta a /{slug}. */
  showcase: { slug: string; name: LocalizedText } | null;
  /** L4: avviso prima di aprire la pagina. */
  contentWarning: ContentWarning | null;
};

export type PublicScreen =
  | {
      status: "ok";
      /** Mostrare il marchio DonkeyTap (versione gratuita). */
      branding: boolean;
      profile: PublicProfile;
      screen: { id: string; notice: LocalizedText | null; noindex: boolean; pin: boolean; locked: boolean };
      tiles: PublicTile[];
    }
  | { status: "moved"; slug: string }
  | { status: "suspended" }
  | { status: "not_found" };

const lockedWifi = z.object({
  ssid: z.string().min(1).max(32),
  security: z.enum(["WPA", "WEP"]),
  password: z.literal("").optional().default(""),
});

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
    parentId: raw.parent_id ?? null,
    highlight: raw.parent_id ? (raw.highlight === "pulse" ? "pulse" : null) : (raw.highlight ?? null),
    warning: raw.content_warning ?? null,
    coded: raw.pin === true,
    schedule: raw.show_from || raw.show_until ? { from: raw.show_from ?? null, until: raw.show_until ?? null } : null,
  };

  // L4: nella pagina pubblica un'icona con il codice arriva senza configurazione.
  if (base.coded && isEmptyObject(raw.config) && raw.type !== "folder" && raw.type !== "menu") {
    return { ...base, type: raw.type, contactKind: null, inActionBar: false, action: { kind: "coded" } };
  }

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
      const config = tileConfigSchemas.panel.safeParse(fillHiddenCodes(raw.config));
      if (!config.success) return null;
      const body = localizedText.parse(config.data.body ?? {});
      const blocks = config.data.blocks ?? [];
      const buttons = (config.data.buttons ?? []).map((b) => ({ label: localizedText.parse(b.label), href: b.href }));
      return { ...base, type: "panel", contactKind: null, inActionBar: false, action: { kind: "panel", body, blocks, buttons } };
    }
    case "wifi": {
      // Con il PIN il database toglie la password: la si chiede a reveal_codes().
      const rawConfig = (raw.config ?? {}) as Record<string, unknown>;
      const locked = typeof rawConfig === "object" && !("password" in rawConfig) && rawConfig.security !== "nopass";
      const config = locked
        ? lockedWifi.safeParse(rawConfig)
        : tileConfigSchemas.wifi.safeParse(raw.config);
      if (!config.success) return null;
      const { ssid, password, security } = config.data;
      return { ...base, type: "wifi", contactKind: null, inActionBar: false, action: { kind: "wifi", ssid, password, security, locked } };
    }
    case "menu": {
      const config = tileConfigSchemas.menu.safeParse(raw.config ?? {});
      if (!config.success) return null;
      // Menù già online: l'icona apre direttamente quella pagina.
      const action: TileAction = config.data.url ? { kind: "external", href: config.data.url } : { kind: "menu" };
      return { ...base, type: "menu", contactKind: null, inActionBar: false, action };
    }
    case "folder":
      return { ...base, type: "folder", contactKind: null, inActionBar: false, parentId: null, action: { kind: "folder" } };
    case "embed": {
      const config = tileConfigSchemas.embed.safeParse(raw.config);
      if (!config.success) return null;
      const player = embedPlayer(config.data.provider, config.data.url);
      if (!player) return null;
      return {
        ...base,
        type: "embed",
        contactKind: null,
        inActionBar: false,
        action: { kind: "embed", provider: config.data.provider, url: config.data.url, ...player },
      };
    }
    case "form": {
      const config = tileConfigSchemas.form.safeParse(raw.config);
      if (!config.success) return null;
      return { ...base, type: "form", contactKind: null, inActionBar: false, action: { kind: "form", form: config.data } };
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
      contentWarning: profile.content_warning ?? null,
    },
    screen,
    tiles: arrangeTiles(value.tiles.map(toPublicTile).filter((t): t is PublicTile => t !== null)),
  };
}

function isEmptyObject(value: unknown): boolean {
  return typeof value === "object" && value !== null && !Array.isArray(value) && Object.keys(value).length === 0;
}

/**
 * L1: tiene le icone delle cartelle solo se la cartella c'è; toglie le
 * cartelle vuote. L'ordine resta quello del titolare.
 */
export function arrangeTiles(tiles: PublicTile[]): PublicTile[] {
  const folders = new Set(tiles.filter((t) => t.action.kind === "folder").map((t) => t.id));
  const kept = tiles.filter((t) => !t.parentId || folders.has(t.parentId));
  const filled = new Set(kept.map((t) => t.parentId).filter(Boolean));
  return kept.filter((t) => t.action.kind !== "folder" || filled.has(t.id));
}

/** Icone della schermata principale (fuori dalle cartelle). */
export function topTiles(tiles: PublicTile[]): PublicTile[] {
  return tiles.filter((t) => !t.parentId);
}

/** Icone dentro una cartella. */
export function folderTiles(tiles: PublicTile[], folderId: string): PublicTile[] {
  return tiles.filter((t) => t.parentId === folderId);
}

/**
 * L'icona si apre nella sua scheda (/i/{id}): schede, Wi-Fi, menù, moduli, contenuti
 * incorporati, icone con il codice e icone con un avviso (L4).
 */
export function opensPanel(tile: PublicTile): boolean {
  const kind = tile.action.kind;
  if (kind === "folder") return false;
  return kind === "panel" || kind === "wifi" || kind === "menu" || kind === "embed" || kind === "form" || kind === "coded" || tile.warning !== null || tile.coded;
}

/** Indirizzo pubblico di un logo caricato dal titolare (bucket logos). */
export function logoUrl(path: string | null): string | null {
  if (!path) return null;
  return `${publicEnv().NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/logos/${path}`;
}
