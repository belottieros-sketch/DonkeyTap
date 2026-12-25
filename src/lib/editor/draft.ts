import type { Locale } from "@/lib/i18n/config";
import { rawTile, toPublicTile, type PublicTile, type PublicScreen } from "@/lib/screen-data";
import type { TileShape } from "@/lib/theme/screen-theme";

import type { BlockType } from "@/lib/tiles/blocks";

import { blockFromForm, putBlock } from "./blocks";
import { tileFromForm, type ServiceOption, type TileKind } from "./tiles";

/*
 * Anteprima dal vivo dell'editor (docs/PIANO-WEB.md): dalla schermata salvata
 * e dai campi del modulo non ancora salvati, la schermata come diventerà.
 * Solo per mostrarla: il salvataggio resta quello delle Server Actions, con i
 * controlli del server e del database. Logica pura, provata in tests/unit.
 */

type OkScreen = Extract<PublicScreen, { status: "ok" }>;

/** Logo di un servizio come lo restituisce get_preview_screen (tabella link_services). */
export type ServiceDisplay = {
  key: string;
  name: string;
  icon: string | null;
  icon_dark: string | null;
  background: string;
  night: "keep" | "glass";
  scale: number;
  url_template: string | null;
};

export type LookOptions = {
  backgrounds: { key: string; image: string; tone: "light" | "dark" }[];
  themes: { key: string; accent: string; tileShape: TileShape }[];
};

/** Da dove arrivano i campi: la pagina dell'editor che li mostra. */
export type DraftSource =
  | { mode: "details" }
  | { mode: "look" }
  | { mode: "tile"; kind: TileKind; tileId: string | null }
  | { mode: "block"; tileId: string; index: number | null; type: BlockType };

/** Segnaposto per un'icona nuova, non ancora salvata. */
export const NEW_TILE_ID = "00000000-0000-4000-8000-000000000000";

const field = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

export type DraftResult = { screen: OkScreen; panelTile: PublicTile | null };

export function applyDraft(
  base: OkScreen,
  source: DraftSource,
  form: FormData,
  options: { lang: Locale; look: LookOptions; services: ServiceDisplay[] },
): DraftResult {
  switch (source.mode) {
    case "details":
      return { screen: applyDetails(base, form, options.lang), panelTile: null };
    case "look":
      return { screen: applyLook(base, form, options.look), panelTile: null };
    case "tile":
      return applyTile(base, source, form, options.lang, options.services);
    case "block":
      return applyBlock(base, source, form, options.lang);
  }
}

/** Nome e descrizione nella lingua predefinita del profilo. */
export function applyDetails(base: OkScreen, form: FormData, lang: Locale): OkScreen {
  const name = field(form, "name");
  const tagline = field(form, "tagline");
  return {
    ...base,
    profile: {
      ...base.profile,
      // Un nome vuoto non si salva: nell'anteprima resta quello di prima.
      name: name ? { ...base.profile.name, [lang]: name } : base.profile.name,
      tagline: { ...base.profile.tagline, [lang]: tagline },
    },
  };
}

/** Sfondo, tema e barra in basso. */
export function applyLook(base: OkScreen, form: FormData, look: LookOptions): OkScreen {
  const background = look.backgrounds.find((b) => b.key === field(form, "background"));
  const theme = look.themes.find((t) => t.key === field(form, "theme"));
  return {
    ...base,
    profile: {
      ...base.profile,
      background: background ? { image: background.image, tone: background.tone } : base.profile.background,
      accent: theme?.accent ?? base.profile.accent,
      tileShape: theme?.tileShape ?? base.profile.tileShape,
      bar: { save: form.get("bar_save") === "on", share: form.get("bar_share") === "on" },
    },
  };
}

/**
 * L'icona che si sta scrivendo, al suo posto (o in fondo se è nuova). Se i
 * campi non bastano ancora per un'icona valida, la schermata resta com'è.
 * Le schede e il Wi-Fi si mostrano aperti.
 */
/** Icone che si aprono in una scheda: nell'anteprima dal vivo si mostrano aperte. */
function isOpenable(tile: PublicTile): boolean {
  return ["panel", "wifi", "menu", "embed", "form"].includes(tile.action.kind);
}

export function applyTile(
  base: OkScreen,
  source: Extract<DraftSource, { mode: "tile" }>,
  form: FormData,
  lang: Locale,
  services: ServiceDisplay[],
): DraftResult {
  const id = source.tileId ?? NEW_TILE_ID;
  const existing = base.tiles.find((t) => t.id === id) ?? null;
  const options: ServiceOption[] = services.map((s) => ({ key: s.key, name: s.name, urlTemplate: s.url_template }));
  const result = tileFromForm(source.kind, form, lang, options);
  if (!result.ok) return { screen: base, panelTile: existing && isOpenable(existing) ? existing : null };

  const draft = result.tile;
  const service = services.find((s) => s.key === draft.service) ?? null;
  const parsed = rawTile.safeParse({
    id,
    type: draft.type,
    label: { ...(existing?.label ?? {}), [lang]: draft.label },
    icon: draft.icon,
    color: null,
    // I blocchi di una scheda (T5) non sono nel modulo dell'icona: restano quelli salvati.
    config:
      draft.type === "panel" && existing?.action.kind === "panel" && existing.action.blocks.length
        ? { ...draft.config, blocks: existing.action.blocks }
        : draft.config,
    in_action_bar: draft.inActionBar && !form.get("parent_id"),
    // Opzioni T7 dal modulo: cartella, evidenza e avviso si vedono subito.
    parent_id: String(form.get("parent_id") ?? "") || null,
    highlight: ["pulse", "large"].includes(String(form.get("highlight"))) ? form.get("highlight") : null,
    content_warning: ["adult", "sensitive"].includes(String(form.get("content_warning"))) ? form.get("content_warning") : null,
    service: service
      ? {
          key: service.key,
          name: service.name,
          icon: service.icon,
          icon_dark: service.icon_dark,
          background: service.background,
          night: service.night,
          scale: service.scale,
        }
      : null,
  });
  const tile = parsed.success ? toPublicTile(parsed.data) : null;
  if (!tile) return { screen: base, panelTile: null };

  const tiles = existing ? base.tiles.map((t) => (t.id === id ? tile : t)) : [...base.tiles, tile];
  const panelTile = isOpenable(tile) ? tile : null;
  return { screen: { ...base, tiles }, panelTile };
}

/** Il blocco che si sta scrivendo (T5), dentro la sua scheda aperta. */
export function applyBlock(
  base: OkScreen,
  source: Extract<DraftSource, { mode: "block" }>,
  form: FormData,
  lang: Locale,
): DraftResult {
  const tile = base.tiles.find((t) => t.id === source.tileId) ?? null;
  if (!tile || tile.action.kind !== "panel") return { screen: base, panelTile: null };
  const result = blockFromForm(source.type, form, lang);
  const blocks = result.ok ? putBlock(tile.action.blocks, source.index, result.block, lang) : null;
  if (!blocks) return { screen: base, panelTile: tile };
  const panelTile: PublicTile = { ...tile, action: { ...tile.action, blocks } };
  return { screen: { ...base, tiles: base.tiles.map((t) => (t.id === tile.id ? panelTile : t)) }, panelTile };
}
