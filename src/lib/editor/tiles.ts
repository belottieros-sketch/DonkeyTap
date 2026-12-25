import { detectEmbedProvider } from "@/lib/tiles/embed";
import { FORM_KINDS, keepLanguages, presetFields, type FormKind } from "@/lib/tiles/form";
import { isLocale } from "@/lib/i18n/config";
import { isAllowedButtonHref, isAllowedHttpsUrl, MAX_PANEL_BUTTONS, tileConfigSchemas } from "@/lib/tiles/links";

/**
 * Icone dall'editor (T2): dai campi del modulo alla riga di `tiles`, con gli
 * stessi controlli del database (src/lib/tiles/links.ts e
 * public.is_valid_tile_config). Logica pura, provata in tests/unit.
 */

export const TILE_KINDS = ["service", "link", "phone", "whatsapp", "email", "map", "panel", "wifi", "menu", "folder", "embed", "form"] as const;
export type TileKind = (typeof TILE_KINDS)[number];

export function isTileKind(value: unknown): value is TileKind {
  return typeof value === "string" && (TILE_KINDS as readonly string[]).includes(value);
}

/** Disegno proposto per ogni tipo; il titolare può cambiarlo. */
export const DEFAULT_ICON: Record<TileKind, string> = {
  service: "globe",
  link: "globe",
  phone: "phone",
  whatsapp: "message-circle",
  email: "mail",
  map: "map-pin",
  panel: "scroll-text",
  wifi: "wifi",
  menu: "utensils",
  folder: "folder",
  embed: "camera",
  form: "clipboard-list",
};

/** Servizio con il logo per i contatti che ne hanno uno. */
const CONTACT_SERVICE: Partial<Record<TileKind, string>> = { whatsapp: "whatsapp", map: "google_maps" };

export type ServiceOption = { key: string; name: string; urlTemplate: string | null };

export type TileErrorCode =
  | "errLabel"
  | "errUrl"
  | "errPhone"
  | "errEmail"
  | "errAddress"
  | "errBody"
  | "errButton"
  | "errWifi"
  | "errService"
  | "errEmbed";

export type TileDraft = {
  type: "link" | "contact" | "panel" | "wifi" | "menu" | "folder" | "embed" | "form";
  service: string | null;
  icon: string;
  label: string;
  config: Record<string, unknown>;
  inActionBar: boolean;
};

/** Tipo dell'editor di un'icona già salvata (null: non modificabile qui, es. file). */
export function kindOf(tile: { type: string; service: string | null; config: Record<string, unknown> }): TileKind | null {
  if (tile.type === "link") return tile.service ? "service" : "link";
  if (tile.type === "panel") return "panel";
  if (tile.type === "wifi") return "wifi";
  if (tile.type === "menu") return "menu";
  if (tile.type === "folder") return "folder";
  if (tile.type === "embed") return "embed";
  if (tile.type === "form") return "form";
  if (tile.type === "contact") {
    const kind = tile.config.kind;
    return isTileKind(kind) ? kind : null;
  }
  return null;
}

/** Numero con prefisso internazionale: toglie spazi e segni, 00 diventa +. */
export function normalizePhone(value: string): string {
  const compact = value.replace(/[\s().\-/]/g, "");
  return compact.startsWith("00") ? `+${compact.slice(2)}` : compact;
}

/** Indirizzo del servizio: incollato intero (https) o dal nome utente. */
export function serviceUrl(service: ServiceOption, value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("https://")) return isAllowedHttpsUrl(trimmed) ? trimmed : null;
  if (!service.urlTemplate) return null;
  const handle = trimmed.replace(/^@/, "");
  if (!/^[A-Za-z0-9._~+-]{1,100}$/.test(handle)) return null;
  return service.urlTemplate.replace("{value}", encodeURIComponent(handle));
}

const get = (form: FormData, name: string) => String(form.get(name) ?? "").trim();

/**
 * Converte il modulo in un'icona. `lang` è la lingua predefinita del
 * profilo: i testi si salvano in quella lingua.
 */
export function tileFromForm(
  kind: TileKind,
  form: FormData,
  lang: string,
  services: ServiceOption[],
): { ok: true; tile: TileDraft } | { ok: false; error: TileErrorCode } {
  const label = get(form, "label");
  if (label.length < 1 || label.length > 40) return { ok: false, error: "errLabel" };
  const icon = /^[a-z0-9-]{1,40}$/.test(get(form, "icon")) ? get(form, "icon") : DEFAULT_ICON[kind];
  const inActionBar = form.get("in_action_bar") === "on";
  const base = { icon, label, inActionBar: false, service: CONTACT_SERVICE[kind] ?? null };

  switch (kind) {
    case "service": {
      const service = services.find((s) => s.key === get(form, "service"));
      const url = service ? serviceUrl(service, get(form, "value")) : null;
      if (!service || !url) return { ok: false, error: "errService" };
      return { ok: true, tile: { ...base, type: "link", service: service.key, config: { url } } };
    }
    case "link": {
      const url = get(form, "url");
      if (!tileConfigSchemas.link.safeParse({ url }).success) return { ok: false, error: "errUrl" };
      return { ok: true, tile: { ...base, type: "link", config: { url } } };
    }
    case "phone":
    case "whatsapp": {
      const value = normalizePhone(get(form, "value"));
      const config = { kind, value };
      if (!tileConfigSchemas.contact.safeParse(config).success) return { ok: false, error: "errPhone" };
      return { ok: true, tile: { ...base, type: "contact", config, inActionBar } };
    }
    case "email": {
      const config = { kind, value: get(form, "value").toLowerCase() };
      if (!tileConfigSchemas.contact.safeParse(config).success) return { ok: false, error: "errEmail" };
      return { ok: true, tile: { ...base, type: "contact", config, inActionBar } };
    }
    case "map": {
      const value = get(form, "value");
      const url = get(form, "url");
      if (value.length < 1 || value.length > 300) return { ok: false, error: "errAddress" };
      if (url && !isAllowedHttpsUrl(url)) return { ok: false, error: "errUrl" };
      const config = url ? { kind, value, url } : { kind, value };
      return { ok: true, tile: { ...base, type: "contact", config, inActionBar } };
    }
    case "panel": {
      // Testo facoltativo (T5): la scheda può avere solo blocchi, aggiunti dopo.
      const body = String(form.get("body") ?? "").replace(/\r\n/g, "\n").trim();
      if (body.length > 5000) return { ok: false, error: "errBody" };
      const buttons: { label: Record<string, string>; href: string }[] = [];
      for (let n = 1; n <= MAX_PANEL_BUTTONS; n++) {
        const text = get(form, `button_label_${n}`);
        const href = get(form, `button_href_${n}`);
        if (!text && !href) continue;
        if (!text || text.length > 30 || !isAllowedButtonHref(href)) return { ok: false, error: "errButton" };
        buttons.push({ label: { [lang]: text }, href });
      }
      const config: Record<string, unknown> = body ? { body: { [lang]: body } } : {};
      if (buttons.length) config.buttons = buttons;
      return { ok: true, tile: { ...base, type: "panel", config } };
    }
    case "wifi": {
      const security = get(form, "security");
      const config = { ssid: get(form, "ssid"), password: String(form.get("password") ?? ""), security };
      if (security === "nopass") config.password = "";
      if (!tileConfigSchemas.wifi.safeParse(config).success) return { ok: false, error: "errWifi" };
      return { ok: true, tile: { ...base, type: "wifi", config } };
    }
    case "menu":
      // I piatti stanno nelle tabelle del menù (T4), non nella configurazione.
      return { ok: true, tile: { ...base, type: "menu", config: {} } };
    case "folder":
      // T7 (L1): le icone dentro hanno parent_id; il disegno lo fanno loro.
      return { ok: true, tile: { ...base, icon: "folder", type: "folder", config: {} } };
    case "embed": {
      // T7 (L3): il servizio si riconosce dall'indirizzo incollato; il logo è il suo.
      const url = get(form, "url");
      const provider = detectEmbedProvider(url);
      if (!provider) return { ok: false, error: "errEmbed" };
      return { ok: true, tile: { ...base, type: "embed", service: provider, config: { provider, url } } };
    }
    case "form": {
      // Icona Modulo: si parte dalle domande del tipo scelto, poi si cambiano nella pagina del modulo.
      const formKind = get(form, "form_kind");
      const chosen: FormKind = (FORM_KINDS as readonly string[]).includes(formKind) ? (formKind as FormKind) : "info";
      const fields = keepLanguages(presetFields(chosen), isLocale(lang) ? [lang] : ["es"]);
      return { ok: true, tile: { ...base, type: "form", config: { kind: chosen, fields } } };
    }
  }
}

/** Unisce un testo nella lingua del profilo con le traduzioni già salvate. */
export function mergeLocalized(
  current: Record<string, string> | null | undefined,
  lang: string,
  value: string,
): Record<string, string> {
  const next = { ...(current ?? {}) };
  if (value) next[lang] = value;
  else delete next[lang];
  return next;
}

/**
 * Testi per lingua di una scheda, uniti a quelli salvati (le altre lingue
 * restano). I blocchi (T5) si modificano dalle loro pagine: qui restano.
 */
export function mergeTileConfig(
  draft: TileDraft,
  previous: Record<string, unknown> | null,
  lang: string,
): Record<string, unknown> {
  // Il link al menù online si cambia dalla pagina del menù, non dal modulo dell'icona.
  if (draft.type === "menu") return previous && typeof previous.url === "string" ? { url: previous.url } : draft.config;
  // Le domande del modulo si cambiano dalla sua pagina: qui restano quelle salvate.
  if (draft.type === "form" && previous && Array.isArray(previous.fields)) return previous;
  if (draft.type !== "panel" || !previous) return draft.config;
  const oldBody = (previous.body ?? {}) as Record<string, string>;
  const newBody = (draft.config.body ?? {}) as Record<string, string>;
  const body = mergeLocalized(oldBody, lang, newBody[lang] ?? "");
  const next: Record<string, unknown> = { ...draft.config };
  if (Object.keys(body).length) next.body = body;
  else delete next.body;
  if (Array.isArray(previous.blocks) && previous.blocks.length) next.blocks = previous.blocks;
  return next;
}

/** Nuovo ordine dopo "sposta su/giù": posizioni 10, 20, 30… */
export function reorder<T extends { id: string }>(items: T[], id: string, direction: "up" | "down"): T[] {
  const index = items.findIndex((item) => item.id === id);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= items.length) return items;
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** Slug proposto dal nome: minuscole senza accenti, trattini, 3–40 caratteri. */
export function slugify(name: string): string {
  const base = name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40)
    .replace(/-+$/g, "");
  return base.length >= 3 ? base : "";
}

export function isValidSlug(slug: string): boolean {
  return /^[a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){2,39}$/.test(slug);
}
