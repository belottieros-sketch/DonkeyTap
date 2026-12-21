import { WEEKDAYS, type Weekday } from "@/lib/hours";
import {
  BLOCK_LIMITS,
  blockSchema,
  contactKinds,
  MAX_BLOCKS,
  WEEKLY_COLORS,
  type Block,
  type BlockType,
  type ContactKind,
} from "@/lib/tiles/blocks";

import { mergeLocalized, normalizePhone } from "./tiles";

/**
 * Blocchi delle schede dall'editor (T5, C1): dai campi del modulo al blocco,
 * con gli stessi controlli dello schema (src/lib/tiles/blocks.ts) e del
 * database (public.is_valid_panel_blocks). I testi si salvano nella lingua
 * predefinita del profilo; le traduzioni già salvate restano (stessa
 * posizione nell'elenco). Logica pura, provata in tests/unit.
 */

export const MAX_PERIODS = BLOCK_LIMITS.periods;
export const MAX_RANGES = BLOCK_LIMITS.ranges;

export type BlockErrorCode =
  | "errTitle"
  | "errContact"
  | "errContactsEmpty"
  | "errRange"
  | "errPeriodDates"
  | "errHoursEmpty"
  | "errWeeklyEmpty"
  | "errList"
  | "errBodyRequired"
  | "errCode"
  | "errTooLong";

type Localized = Record<string, string>;

const get = (form: FormData, name: string) => String(form.get(name) ?? "").trim();
const multiline = (form: FormData, name: string) => String(form.get(name) ?? "").replace(/\r\n/g, "\n").trim();
const len = (value: string) => Array.from(value).length;
const loc = (lang: string, value: string): Localized => ({ [lang]: value });

/** Giorno e mese da due menu a tendina: "MM-DD", o null se il periodo non ha date. */
export function monthDay(day: string, month: string): string | null | "invalid" {
  if (!day && !month) return null;
  const d = Number(day);
  const m = Number(month);
  if (!Number.isInteger(d) || !Number.isInteger(m) || m < 1 || m > 12 || d < 1) return "invalid";
  const max = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1];
  if (d > max) return "invalid";
  return `${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

/** Il blocco scritto nel modulo, o il primo errore. */
export function blockFromForm(type: BlockType, form: FormData, lang: string): { ok: true; block: Block } | { ok: false; error: BlockErrorCode } {
  const titleText = get(form, "title");
  if (len(titleText) > BLOCK_LIMITS.title) return { ok: false, error: "errTitle" };
  const title = titleText ? { title: loc(lang, titleText) } : {};

  let block: Block;
  switch (type) {
    case "contacts": {
      const items = [];
      for (let n = 1; n <= BLOCK_LIMITS.contacts; n++) {
        const label = get(form, `c${n}_label`);
        const raw = get(form, `c${n}_value`);
        const note = get(form, `c${n}_note`);
        if (!label && !raw) continue;
        const kind = get(form, `c${n}_kind`) as ContactKind;
        if (!label || !raw || !contactKinds.includes(kind)) return { ok: false, error: "errContact" };
        if (len(label) > BLOCK_LIMITS.contactLabel || len(note) > BLOCK_LIMITS.contactNote) return { ok: false, error: "errTooLong" };
        const value = kind === "phone" || kind === "whatsapp" ? normalizePhone(raw) : kind === "email" ? raw.toLowerCase() : raw;
        items.push({ label: loc(lang, label), kind, value, ...(note ? { note: loc(lang, note) } : {}) });
      }
      if (items.length === 0) return { ok: false, error: "errContactsEmpty" };
      block = { type, ...title, items };
      break;
    }
    case "hours": {
      const periods = [];
      for (let p = 1; p <= MAX_PERIODS; p++) {
        const days: Partial<Record<Weekday, [string, string][]>> = {};
        let filled = 0;
        for (const day of WEEKDAYS) {
          const ranges: [string, string][] = [];
          for (let r = 1; r <= MAX_RANGES; r++) {
            const from = get(form, `p${p}_${day}_${r}_from`);
            const to = get(form, `p${p}_${day}_${r}_to`);
            if (!from && !to) continue;
            if (!from || !to || from === to) return { ok: false, error: "errRange" };
            ranges.push([from, to]);
          }
          days[day] = ranges;
          filled += ranges.length;
        }
        const label = get(form, `p${p}_label`);
        if (filled === 0) continue;
        if (len(label) > BLOCK_LIMITS.periodLabel) return { ok: false, error: "errTooLong" };
        const from = monthDay(get(form, `p${p}_from_day`), get(form, `p${p}_from_month`));
        const to = monthDay(get(form, `p${p}_to_day`), get(form, `p${p}_to_month`));
        if (from === "invalid" || to === "invalid" || (from === null) !== (to === null)) return { ok: false, error: "errPeriodDates" };
        periods.push({ ...(label ? { label: loc(lang, label) } : {}), ...(from && to ? { from, to } : {}), days });
      }
      if (periods.length === 0) return { ok: false, error: "errHoursEmpty" };
      block = { type, ...title, periods };
      break;
    }
    case "weekly": {
      const items = [];
      for (let n = 1; n <= BLOCK_LIMITS.weeklyItems; n++) {
        const label = get(form, `w${n}_label`);
        if (!label) continue;
        if (len(label) > BLOCK_LIMITS.weeklyLabel) return { ok: false, error: "errTooLong" };
        const day = get(form, `w${n}_day`) as Weekday;
        const color = get(form, `w${n}_color`);
        if (!WEEKDAYS.includes(day)) return { ok: false, error: "errWeeklyEmpty" };
        const known = (WEEKLY_COLORS as readonly string[]).includes(color);
        items.push({ day, label: loc(lang, label), ...(known ? { color: color as (typeof WEEKLY_COLORS)[number] } : {}) });
      }
      if (items.length === 0) return { ok: false, error: "errWeeklyEmpty" };
      block = { type, ...title, items };
      break;
    }
    case "list": {
      const lines = multiline(form, "items")
        .split("\n")
        .map((line) => line.replace(/^\s*[-•*·]\s*/, "").trim())
        .filter(Boolean);
      if (lines.length === 0 || lines.length > BLOCK_LIMITS.listItems || lines.some((l) => len(l) > BLOCK_LIMITS.listItem)) {
        return { ok: false, error: "errList" };
      }
      block = { type, ...title, items: lines.map((line) => loc(lang, line)) };
      break;
    }
    case "code": {
      // C4: nome e codice; il codice si scrive com'è (spazi interni compresi).
      const items = [];
      for (let n = 1; n <= BLOCK_LIMITS.codes; n++) {
        const label = get(form, `k${n}_label`);
        const value = get(form, `k${n}_value`);
        if (!label && !value) continue;
        if (!label || !value || /[\u0000-\u001f\u007f]/.test(value)) return { ok: false, error: "errCode" };
        if (len(label) > BLOCK_LIMITS.codeLabel || len(value) > BLOCK_LIMITS.codeValue) return { ok: false, error: "errTooLong" };
        items.push({ label: loc(lang, label), value });
      }
      if (items.length === 0) return { ok: false, error: "errCode" };
      block = { type, ...title, items };
      break;
    }
    case "notice":
    case "text": {
      const body = multiline(form, "body");
      const max = type === "notice" ? BLOCK_LIMITS.notice : BLOCK_LIMITS.text;
      if (!body) return { ok: false, error: "errBodyRequired" };
      if (len(body) > max) return { ok: false, error: "errTooLong" };
      block =
        type === "notice"
          ? { type, ...title, body: loc(lang, body), tone: get(form, "tone") === "warning" ? "warning" : "info" }
          : { type, ...title, body: loc(lang, body) };
      break;
    }
  }
  // Ultimo controllo con lo schema condiviso (numeri, indirizzi, orari).
  const parsed = blockSchema.safeParse(block);
  if (!parsed.success) {
    if (type === "contacts") return { ok: false, error: "errContact" };
    if (type === "hours") return { ok: false, error: "errRange" };
    return { ok: false, error: "errTooLong" };
  }
  return { ok: true, block: parsed.data };
}

const keep = (prev: Localized | undefined, next: Localized | undefined, lang: string): Localized | undefined => {
  if (!next) return undefined;
  return mergeLocalized(prev, lang, next[lang] ?? "");
};

/** Unisce le traduzioni del blocco salvato (stesso tipo, stessa posizione nell'elenco). */
export function mergeBlock(next: Block, previous: Block | undefined, lang: string): Block {
  if (!previous || previous.type !== next.type) return next;
  const title = keep(previous.title, next.title, lang);
  const withTitle = <T extends Block>(b: T): T => (title ? { ...b, title } : b);
  switch (next.type) {
    case "contacts": {
      const prev = previous as typeof next;
      return withTitle({
        ...next,
        items: next.items.map((item, i) => {
          const note = keep(prev.items[i]?.note, item.note, lang);
          return { ...item, label: keep(prev.items[i]?.label, item.label, lang)!, ...(note ? { note } : {}) };
        }),
      });
    }
    case "hours": {
      const prev = previous as typeof next;
      return withTitle({
        ...next,
        periods: next.periods.map((period, i) => {
          const label = keep(prev.periods[i]?.label, period.label, lang);
          return label ? { ...period, label } : period;
        }),
      });
    }
    case "weekly": {
      const prev = previous as typeof next;
      return withTitle({ ...next, items: next.items.map((item, i) => ({ ...item, label: keep(prev.items[i]?.label, item.label, lang)! })) });
    }
    case "list": {
      const prev = previous as typeof next;
      return withTitle({ ...next, items: next.items.map((item, i) => keep(prev.items[i], item, lang)!) });
    }
    case "code": {
      const prev = previous as typeof next;
      return withTitle({ ...next, items: next.items.map((item, i) => ({ ...item, label: keep(prev.items[i]?.label, item.label, lang)! })) });
    }
    case "notice":
    case "text": {
      const prev = previous as typeof next;
      return withTitle({ ...next, body: keep(prev.body, next.body, lang)! });
    }
  }
}

/** Elenco dei blocchi dopo aver salvato quello in posizione `index` (null: nuovo, in fondo). */
export function putBlock(blocks: Block[], index: number | null, block: Block, lang: string): Block[] | null {
  if (index === null) return blocks.length >= MAX_BLOCKS ? null : [...blocks, block];
  if (index < 0 || index >= blocks.length) return null;
  return blocks.map((b, i) => (i === index ? mergeBlock(block, b, lang) : b));
}

export function moveBlock(blocks: Block[], index: number, direction: "up" | "down"): Block[] {
  const target = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || index >= blocks.length || target < 0 || target >= blocks.length) return blocks;
  const next = [...blocks];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** Configurazione della scheda con i nuovi blocchi; senza blocchi la chiave sparisce. */
export function withBlocks(config: Record<string, unknown>, blocks: Block[]): Record<string, unknown> {
  const next = { ...config };
  if (blocks.length) next.blocks = blocks;
  else delete next.blocks;
  return next;
}
