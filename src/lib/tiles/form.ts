import { z } from "zod";

import { LOCALES, type Locale, type LocalizedText } from "@/lib/i18n/config";

/**
 * Icona Modulo (decisioni di Eros del 2026-12-25, docs/PIANO-MODULO.md):
 * richiesta informazioni, prenotazione, iscrizione o domande scelte dal
 * titolare. Stesse regole del database (public.is_valid_form_config e
 * public.submit_form): qui la prima difesa, lì l'ultima.
 */

export const FORM_KINDS = ["info", "booking", "signup", "custom"] as const;
export type FormKind = (typeof FORM_KINDS)[number];

export const FIELD_TYPES = ["text", "textarea", "email", "phone", "date", "time", "number", "choice", "checkbox"] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export const MAX_FORM_FIELDS = 12;
export const MAX_FORM_OPTIONS = 10;

const NO_CONTROL = /^[^\u0000-\u001f\u007f]*$/;
const text = (max: number) => z.string().min(1).max(max).regex(NO_CONTROL);
const localizedMax = (max: number) =>
  z.partialRecord(z.enum(LOCALES), text(max)).refine((v) => Object.keys(v).length > 0, "Testo vuoto");

export const formFieldSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9_]{1,20}$/),
    type: z.enum(FIELD_TYPES),
    label: localizedMax(80),
    required: z.boolean().optional(),
    options: z.array(localizedMax(60)).min(2).max(MAX_FORM_OPTIONS).optional(),
  })
  .strict()
  .refine((f) => (f.type === "choice") === (f.options !== undefined), "Scelte solo per il tipo «scelta»");

export const formConfigSchema = z
  .object({
    kind: z.enum(FORM_KINDS),
    intro: localizedMax(500).optional(),
    fields: z.array(formFieldSchema).min(1).max(MAX_FORM_FIELDS),
    thanks: localizedMax(300).optional(),
  })
  .strict()
  .refine((c) => new Set(c.fields.map((f) => f.id)).size === c.fields.length, "Domande con lo stesso identificativo");

export type FormField = z.infer<typeof formFieldSchema>;
export type FormConfig = z.infer<typeof formConfigSchema>;

// ---------------------------------------------------------------------------
// Tipi pronti: le domande nelle 5 lingue, poi l'editor tiene le lingue della pagina.
// ---------------------------------------------------------------------------

type Words = Record<Locale, string>;
const W = {
  name: { es: "Nombre", en: "Name", it: "Nome", de: "Name", ru: "Имя" },
  email: { es: "Email", en: "Email", it: "Email", de: "E-Mail", ru: "Эл. почта" },
  phone: { es: "Teléfono", en: "Phone", it: "Telefono", de: "Telefon", ru: "Телефон" },
  message: { es: "Mensaje", en: "Message", it: "Messaggio", de: "Nachricht", ru: "Сообщение" },
  date: { es: "Fecha", en: "Date", it: "Data", de: "Datum", ru: "Дата" },
  time: { es: "Hora", en: "Time", it: "Ora", de: "Uhrzeit", ru: "Время" },
  people: { es: "Personas", en: "People", it: "Persone", de: "Personen", ru: "Гостей" },
  notes: { es: "Notas", en: "Notes", it: "Note", de: "Anmerkungen", ru: "Комментарий" },
} satisfies Record<string, Words>;

function field(id: string, type: FieldType, label: Words, required = false): FormField {
  return { id, type, label: { ...label }, ...(required ? { required: true } : {}) };
}

/** Domande di partenza per ogni tipo; «custom» parte da nome ed email. */
export function presetFields(kind: FormKind): FormField[] {
  switch (kind) {
    case "info":
      return [field("name", "text", W.name, true), field("email", "email", W.email), field("phone", "phone", W.phone), field("message", "textarea", W.message, true)];
    case "booking":
      return [
        field("name", "text", W.name, true),
        field("phone", "phone", W.phone, true),
        field("email", "email", W.email),
        field("date", "date", W.date, true),
        field("time", "time", W.time, true),
        field("people", "number", W.people, true),
        field("notes", "textarea", W.notes),
      ];
    case "signup":
      return [field("name", "text", W.name, true), field("email", "email", W.email, true)];
    case "custom":
      return [field("name", "text", W.name, true), field("email", "email", W.email)];
  }
}

/** Tiene solo le lingue scelte (la pagina) nelle domande; mai un testo vuoto. */
export function keepLanguages(fields: FormField[], languages: readonly Locale[]): FormField[] {
  const pick = (value: LocalizedText): Record<string, string> => {
    const out: Record<string, string> = {};
    for (const lang of languages) if (value[lang]) out[lang] = value[lang]!;
    if (!Object.keys(out).length) {
      const first = Object.entries(value).find(([, v]) => v);
      if (first) out[languages[0] ?? first[0]] = first[1]!;
    }
    return out;
  };
  return fields.map((f) => ({ ...f, label: pick(f.label), ...(f.options ? { options: f.options.map(pick) } : {}) }));
}

// ---------------------------------------------------------------------------
// Risposte: stessi controlli di public.submit_form
// ---------------------------------------------------------------------------

const EMAIL = /^[^@\s<>"]+@[^@\s<>"]+\.[A-Za-z]{2,}$/;
const PHONE = /^\+?[0-9][0-9 ().-]{5,24}$/;
const CONTROL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/;

export type AnswerError = "required" | "invalid";

/** Data di oggi (aaaa-mm-gg) come la vede il database, con un giorno di margine. */
function isoDay(offsetDays: number, now: Date): string {
  return new Date(now.getTime() + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

export function checkAnswer(f: FormField, raw: string, now = new Date()): AnswerError | null {
  const value = f.type === "checkbox" ? (["on", "true", "1"].includes(raw) ? "true" : "") : raw.trim();
  if (!value) return f.required ? "required" : null;
  if (CONTROL.test(value)) return "invalid";
  switch (f.type) {
    case "text":
      return value.length <= 200 ? null : "invalid";
    case "textarea":
      return value.length <= 2000 ? null : "invalid";
    case "email":
      return value.length <= 254 && EMAIL.test(value) ? null : "invalid";
    case "phone":
      return PHONE.test(value) ? null : "invalid";
    case "date":
      return /^\d{4}-\d{2}-\d{2}$/.test(value) && value >= isoDay(-1, now) && value <= isoDay(730, now) ? null : "invalid";
    case "time":
      return /^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? null : "invalid";
    case "number":
      return /^\d{1,5}$/.test(value) ? null : "invalid";
    case "choice":
      return /^\d{1,2}$/.test(value) && Number(value) < (f.options?.length ?? 0) ? null : "invalid";
    case "checkbox":
      return null;
  }
}

/** Legge le risposte dal modulo inviato (campi `f_{id}`) e le controlla. */
export function readAnswers(
  config: FormConfig,
  get: (name: string) => string,
  now = new Date(),
): { answers: Record<string, string>; errors: Record<string, AnswerError> } {
  const answers: Record<string, string> = {};
  const errors: Record<string, AnswerError> = {};
  for (const f of config.fields) {
    const raw = get(`f_${f.id}`);
    const error = checkAnswer(f, raw, now);
    if (error) errors[f.id] = error;
    else if (raw.trim()) answers[f.id] = raw.trim();
  }
  return { answers, errors };
}

/** Il modulo ha una domanda email: si può chiedere una copia. */
export function hasEmailField(config: FormConfig): boolean {
  return config.fields.some((f) => f.type === "email");
}

/** Risposta salvata (copia di submit_form): {id, type, label, value}. */
export type SavedAnswer = { id: string; type: FieldType; label: string; value: string };

export const savedAnswersSchema = z.array(
  z.object({ id: z.string(), type: z.enum(FIELD_TYPES), label: z.string(), value: z.string() }),
);
