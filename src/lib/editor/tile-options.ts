/**
 * Opzioni di un'icona dall'editor (T7): cartella (L1), evidenza (L2), avviso
 * (L4), codice (L4) e date (L5). Logica pura, provata in tests/unit; gli
 * stessi controlli li rifà il database.
 */

export type TileOptions = {
  parentId: string | null;
  highlight: "pulse" | "large" | null;
  warning: "adult" | "sensitive" | null;
  /** Date in UTC (ISO); null = senza limite. Undefined = campo assente (modulo spento). */
  showFrom: string | null | undefined;
  showUntil: string | null | undefined;
  /** Codice nuovo; "" = togliere il codice; undefined = lasciarlo com'è. */
  pin: string | undefined;
};

export type TileOptionsError = "errFolder" | "errHighlight" | "errSchedule" | "errPin";

/** Tipi di icona che possono avere un codice (il contenuto si apre dalla scheda). */
export const PIN_TYPES = new Set(["link", "file", "embed"]);

const get = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const LOCAL = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/;

/** Scarto (ms) tra l'ora di un fuso e UTC in un dato istante. */
function zoneOffset(instant: number, timeZone: string): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(new Date(instant))
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(+parts.year!, +parts.month! - 1, +parts.day!, +parts.hour!, +parts.minute!, +parts.second!);
  return asUtc - Math.floor(instant / 1000) * 1000;
}

/** "2026-12-31T20:00" nel fuso dell'organizzazione → istante UTC (ISO); null se non valido. */
export function zonedToUtc(local: string, timeZone: string): string | null {
  const m = LOCAL.exec(local);
  if (!m) return null;
  const naive = Date.UTC(+m[1]!, +m[2]! - 1, +m[3]!, +m[4]!, +m[5]!);
  if (Number.isNaN(naive)) return null;
  let instant = naive - zoneOffset(naive, timeZone);
  // Seconda passata per i cambi d'ora.
  instant = naive - zoneOffset(instant, timeZone);
  return new Date(instant).toISOString();
}

/** Istante UTC → "AAAA-MM-GGTHH:MM" nel fuso dell'organizzazione (per i campi del modulo). */
export function utcToZoned(iso: string | null | undefined, timeZone: string): string {
  if (!iso) return "";
  const instant = Date.parse(iso);
  if (Number.isNaN(instant)) return "";
  const local = new Date(instant + zoneOffset(instant, timeZone));
  return local.toISOString().slice(0, 16);
}

/**
 * Legge le opzioni dal modulo. `folders`: cartelle della schermata (diverse
 * dall'icona stessa); `scheduling`: il modulo Icone programmate è attivo.
 */
export function tileOptionsFromForm(
  form: FormData,
  {
    type,
    folders,
    timeZone,
    scheduling,
  }: { type: string; folders: readonly string[]; timeZone: string; scheduling: boolean },
): { ok: true; options: TileOptions } | { ok: false; error: TileOptionsError } {
  const parent = get(form, "parent_id");
  const parentId = parent && type !== "folder" ? parent : null;
  if (parentId && (!UUID.test(parentId) || !folders.includes(parentId))) return { ok: false, error: "errFolder" };

  const rawHighlight = get(form, "highlight");
  const highlight = rawHighlight === "pulse" || rawHighlight === "large" ? rawHighlight : null;
  if (highlight === "large" && parentId) return { ok: false, error: "errHighlight" };

  const rawWarning = get(form, "content_warning");
  const warning = rawWarning === "adult" || rawWarning === "sensitive" ? rawWarning : null;

  let showFrom: string | null | undefined;
  let showUntil: string | null | undefined;
  if (scheduling) {
    const from = get(form, "show_from");
    const until = get(form, "show_until");
    showFrom = from ? zonedToUtc(from, timeZone) : null;
    showUntil = until ? zonedToUtc(until, timeZone) : null;
    if ((from && !showFrom) || (until && !showUntil)) return { ok: false, error: "errSchedule" };
    if (showFrom && showUntil && showUntil <= showFrom) return { ok: false, error: "errSchedule" };
  }

  let pin: string | undefined;
  if (PIN_TYPES.has(type)) {
    const value = get(form, "tile_pin");
    if (form.get("tile_pin_remove") === "on") pin = "";
    else if (value) {
      if (!/^[A-Za-z0-9]{4,20}$/.test(value)) return { ok: false, error: "errPin" };
      pin = value;
    }
  }

  return { ok: true, options: { parentId, highlight, warning, showFrom, showUntil, pin } };
}

/**
 * Ordine nuovo dopo "sposta su/giù" tra le icone dello stesso livello
 * (schermata o stessa cartella): le altre restano al loro posto.
 */
export function reorderSiblings<T extends { id: string; parent_id: string | null }>(
  items: T[],
  id: string,
  direction: "up" | "down",
): T[] {
  const moving = items.find((item) => item.id === id);
  if (!moving) return items;
  const siblings = items.filter((item) => item.parent_id === moving.parent_id);
  const index = siblings.findIndex((item) => item.id === id);
  const target = direction === "up" ? index - 1 : index + 1;
  if (target < 0 || target >= siblings.length) return items;
  const swapped = [...siblings];
  [swapped[index], swapped[target]] = [swapped[target]!, swapped[index]!];
  let next = 0;
  return items.map((item) => (item.parent_id === moving.parent_id ? swapped[next++]! : item));
}

/** Elenco per l'editor: le icone di una cartella subito sotto la cartella. */
export function treeOrder<T extends { id: string; parent_id: string | null }>(items: T[]): (T & { depth: 0 | 1 })[] {
  const out: (T & { depth: 0 | 1 })[] = [];
  const ids = new Set(items.map((i) => i.id));
  for (const item of items) {
    if (item.parent_id && ids.has(item.parent_id)) continue;
    out.push({ ...item, depth: 0 });
    for (const child of items) if (child.parent_id === item.id) out.push({ ...child, depth: 1 });
  }
  return out;
}
