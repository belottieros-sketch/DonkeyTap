import { z } from "zod";

import { WEEKDAYS, localWeekMinute, type OpeningHours, type Weekday } from "@/lib/hours";

/*
 * Schede a blocchi (T5, piano approvato da Eros il 2026-12-21): una scheda
 * (`panel`) è una sequenza di blocchi al posto di un testo unico. Stesse
 * regole di public.is_valid_panel_blocks nel database: qui la prima difesa,
 * lì l'ultima. Logica pura, provata in tests/unit/blocks.test.ts.
 */

export const MAX_BLOCKS = 20;
export const BLOCK_TYPES = ["contacts", "hours", "weekly", "list", "notice", "text", "code"] as const;
export type BlockType = (typeof BLOCK_TYPES)[number];

export const BLOCK_LIMITS = {
  title: 60,
  text: 2000,
  notice: 500,
  listItem: 120,
  listItems: 30,
  contactLabel: 60,
  contactNote: 80,
  contacts: 20,
  weeklyLabel: 80,
  weeklyItems: 21,
  periodLabel: 60,
  periods: 4,
  ranges: 3,
  codeLabel: 60,
  codeValue: 40,
  codes: 10,
} as const;

/** Colori del calendario: quelli dei bidoni, più neutri. */
export const WEEKLY_COLORS = ["brown", "grey", "green", "yellow", "blue", "white", "red", "orange", "purple", "black"] as const;
export type WeeklyColor = (typeof WEEKLY_COLORS)[number];

const HTTPS_URL = /^https:\/\/[A-Za-z0-9.-]+(:\d+)?(\/[^\s<>"]*)?$/;
const CALL = /^(\+[1-9]\d{6,14}|[1-9]\d{2,5})$/;
const PHONE = /^\+[1-9]\d{6,14}$/;
const EMAIL = /^[^@\s<>"]+@[^@\s<>"]+\.[A-Za-z]{2,}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$|^24:00$/;
const MONTH_DAY = /^(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

const text = (max: number) =>
  z
    .record(z.string(), z.string())
    .refine((v) => Object.entries(v).every(([lang, t]) => /^(es|en|it|de|ru)$/.test(lang) && t.length >= 1 && Array.from(t).length <= max));
const required = (max: number) => text(max).refine((v) => Object.keys(v).length > 0);
const title = text(BLOCK_LIMITS.title).optional();

export const contactKinds = ["phone", "whatsapp", "email", "web"] as const;
export type ContactKind = (typeof contactKinds)[number];

export function isValidContactValue(kind: ContactKind, value: string): boolean {
  switch (kind) {
    case "phone":
      return CALL.test(value);
    case "whatsapp":
      return PHONE.test(value);
    case "email":
      return value.length <= 254 && EMAIL.test(value);
    case "web":
      return value.length <= 2000 && HTTPS_URL.test(value);
  }
}

const contactItem = z
  .object({
    label: required(BLOCK_LIMITS.contactLabel),
    kind: z.enum(contactKinds),
    value: z.string(),
    note: text(BLOCK_LIMITS.contactNote).optional(),
  })
  .refine((c) => isValidContactValue(c.kind, c.value));

/*
 * Codici d'accesso (C4): porta, cassetta delle chiavi. Con il PIN della casa la
 * pagina pubblica arriva senza `value` (lo toglie il database) e la vista lo
 * chiede a reveal_codes(); qui il valore vuoto è quindi ammesso, il database
 * richiede almeno un carattere quando si salva.
 */
const NO_CONTROL = /^[^\u0000-\u001f\u007f]*$/;
const codeItem = z.object({
  label: required(BLOCK_LIMITS.codeLabel),
  value: z.string().max(BLOCK_LIMITS.codeValue).regex(NO_CONTROL),
});

const range = z.tuple([z.string().regex(TIME), z.string().regex(TIME)]).refine(([a, b]) => a !== b);
const days = z
  .partialRecord(z.enum(WEEKDAYS), z.array(range).max(BLOCK_LIMITS.ranges))
  .refine((d) => Object.keys(d).length > 0);

const period = z
  .object({
    label: text(BLOCK_LIMITS.periodLabel).optional(),
    from: z.string().regex(MONTH_DAY).optional(),
    to: z.string().regex(MONTH_DAY).optional(),
    days,
  })
  .refine((p) => (p.from === undefined) === (p.to === undefined), "Periodo: servono inizio e fine");

export const blockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("contacts"), title, items: z.array(contactItem).min(1).max(BLOCK_LIMITS.contacts) }),
  z.object({ type: z.literal("hours"), title, periods: z.array(period).min(1).max(BLOCK_LIMITS.periods) }),
  z.object({
    type: z.literal("weekly"),
    title,
    items: z
      .array(z.object({ day: z.enum(WEEKDAYS), label: required(BLOCK_LIMITS.weeklyLabel), color: z.enum(WEEKLY_COLORS).optional() }))
      .min(1)
      .max(BLOCK_LIMITS.weeklyItems),
  }),
  z.object({ type: z.literal("list"), title, items: z.array(required(BLOCK_LIMITS.listItem)).min(1).max(BLOCK_LIMITS.listItems) }),
  z.object({ type: z.literal("notice"), title, body: required(BLOCK_LIMITS.notice), tone: z.enum(["info", "warning"]) }),
  z.object({ type: z.literal("text"), title, body: required(BLOCK_LIMITS.text) }),
  z.object({ type: z.literal("code"), title, items: z.array(codeItem).min(1).max(BLOCK_LIMITS.codes) }),
]);

export const blocksSchema = z.array(blockSchema).min(1).max(MAX_BLOCKS);

export type Block = z.infer<typeof blockSchema>;
export type BlockOf<T extends BlockType> = Extract<Block, { type: T }>;
export type HoursPeriod = BlockOf<"hours">["periods"][number];
export type ContactItem = BlockOf<"contacts">["items"][number];

/** Ha segreti da proteggere col PIN (C4)? Wi-Fi con password o blocchi Codice. */
export function hasCodeBlocks(blocks: readonly Block[] | undefined): boolean {
  return (blocks ?? []).some((b) => b.type === "code");
}

/** Configurazione grezza dal database: i codici nascosti dal PIN arrivano senza `value`. */
export function fillHiddenCodes(config: unknown): unknown {
  if (!config || typeof config !== "object" || !Array.isArray((config as { blocks?: unknown }).blocks)) return config;
  const blocks = (config as { blocks: unknown[] }).blocks.map((b) => {
    if (!b || typeof b !== "object" || (b as { type?: unknown }).type !== "code") return b;
    const items = (b as { items?: unknown }).items;
    if (!Array.isArray(items)) return b;
    return { ...b, items: items.map((i) => (i && typeof i === "object" && !("value" in i) ? { ...i, value: "" } : i)) };
  });
  return { ...config, blocks };
}

/** Indirizzo di un contatto di un blocco. */
export function contactItemHref(item: Pick<ContactItem, "kind" | "value">): string {
  switch (item.kind) {
    case "phone":
      return `tel:${item.value}`;
    case "whatsapp":
      return `https://wa.me/${item.value.replace(/\D/g, "")}`;
    case "email":
      return `mailto:${item.value}`;
    case "web":
      return item.value;
  }
}

/** Mese e giorno ("MM-DD") di oggi nel fuso indicato. */
export function localMonthDay(now: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, month: "2-digit", day: "2-digit" }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return `${get("month")}-${get("day")}`;
}

/** Il periodo vale in quella data? Ammette i periodi a cavallo dell'anno (01-10 → 03-31). */
export function periodCovers(p: Pick<HoursPeriod, "from" | "to">, monthDay: string): boolean {
  if (!p.from || !p.to) return true;
  return p.from <= p.to ? monthDay >= p.from && monthDay <= p.to : monthDay >= p.from || monthDay <= p.to;
}

/** Indice del periodo in corso (il primo che copre la data), o null. */
export function activePeriodIndex(periods: Pick<HoursPeriod, "from" | "to">[], timeZone: string, now: Date = new Date()): number | null {
  const today = localMonthDay(now, timeZone);
  const index = periods.findIndex((p) => periodCovers(p, today));
  return index < 0 ? null : index;
}

export function periodHours(p: HoursPeriod): OpeningHours {
  return p.days as OpeningHours;
}

/** Giorno della settimana di oggi nel fuso indicato. */
export function localWeekday(now: Date, timeZone: string): Weekday {
  return WEEKDAYS[Math.floor(localWeekMinute(now, timeZone) / (24 * 60))] ?? "mon";
}

/** Domani, dato oggi. */
export function nextWeekday(day: Weekday): Weekday {
  return WEEKDAYS[(WEEKDAYS.indexOf(day) + 1) % 7];
}

/** Giorni consecutivi con gli stessi orari, per una tabella più corta: "Lun–Ven 8:30–12:30". */
export function groupDays(days: Partial<Record<Weekday, [string, string][]>>): { from: Weekday; to: Weekday; ranges: [string, string][] }[] {
  const groups: { from: Weekday; to: Weekday; ranges: [string, string][] }[] = [];
  for (const day of WEEKDAYS) {
    const ranges = days[day];
    if (!ranges) continue;
    const last = groups.at(-1);
    const key = JSON.stringify(ranges);
    if (last && JSON.stringify(last.ranges) === key && WEEKDAYS.indexOf(last.to) === WEEKDAYS.indexOf(day) - 1) last.to = day;
    else groups.push({ from: day, to: day, ranges });
  }
  return groups;
}

/** Prefissi dei paesi più frequenti: solo per mostrare il numero più leggibile. */
const COUNTRY_CODES = ["1", "7", "33", "34", "39", "41", "43", "44", "49", "351", "352", "353"];

/** "+390307479207" → "+39 030 7479207"; i numeri brevi e gli altri restano come sono. */
export function displayPhone(value: string): string {
  if (!value.startsWith("+")) return value;
  const digits = value.slice(1);
  const cc = COUNTRY_CODES.filter((c) => digits.startsWith(c)).sort((a, b) => b.length - a.length)[0];
  if (!cc) return value;
  const rest = digits.slice(cc.length);
  // In Italia i fissi iniziano con 0 e il prefisso di zona ha 2–4 cifre: si separa solo per 02/06 e 0xx.
  if (cc === "39" && rest.startsWith("0")) {
    const area = /^0[26]/.test(rest) ? 2 : 3;
    return `+39 ${rest.slice(0, area)} ${rest.slice(area)}`;
  }
  if (cc === "39" && rest.startsWith("3")) return `+39 ${rest.slice(0, 3)} ${rest.slice(3)}`;
  if (cc === "34" && rest.length === 9) return `+34 ${rest.slice(0, 3)} ${rest.slice(3, 6)} ${rest.slice(6)}`;
  return `+${cc} ${rest}`;
}
