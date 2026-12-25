import { mergeLocalized } from "@/lib/editor/tiles";
import type { Locale } from "@/lib/i18n/config";
import {
  FIELD_TYPES,
  FORM_KINDS,
  formConfigSchema,
  keepLanguages,
  MAX_FORM_FIELDS,
  MAX_FORM_OPTIONS,
  presetFields,
  type FieldType,
  type FormConfig,
  type FormField,
  type FormKind,
} from "@/lib/tiles/form";

/**
 * Icona Modulo nell'editor: dai campi dei moduli dell'editor alla
 * configurazione, con gli stessi controlli di src/lib/tiles/form.ts e del
 * database. I testi si scrivono nella lingua predefinita della pagina; le
 * altre lingue già salvate restano. Logica pura, provata in tests/unit.
 */

export type FormEditorError = "errLabel" | "errOptions" | "errIntro" | "errThanks" | "errFull" | "errEmail";

const get = (form: FormData, name: string) => String(form.get(name) ?? "").replace(/\r\n/g, "\n").trim();

export function isFormKind(value: unknown): value is FormKind {
  return typeof value === "string" && (FORM_KINDS as readonly string[]).includes(value);
}

export function isFieldType(value: unknown): value is FieldType {
  return typeof value === "string" && (FIELD_TYPES as readonly string[]).includes(value);
}

/** Configurazione di partenza per un tipo, nelle lingue della pagina. */
export function presetConfig(kind: FormKind, languages: readonly Locale[]): FormConfig {
  return { kind, fields: keepLanguages(presetFields(kind), languages) };
}

/** Legge la configurazione salvata; null se non è valida. */
export function readFormConfig(value: unknown): FormConfig | null {
  const parsed = formConfigSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

/** Introduzione e testo di conferma (facoltativi), uniti alle altre lingue. */
export function applyTexts(config: FormConfig, form: FormData, lang: string): { ok: true; config: FormConfig } | { ok: false; error: FormEditorError } {
  const intro = get(form, "intro");
  const thanks = get(form, "thanks");
  if (intro.length > 500) return { ok: false, error: "errIntro" };
  if (thanks.length > 300) return { ok: false, error: "errThanks" };
  const next: FormConfig = { ...config };
  const introText = mergeLocalized(config.intro as Record<string, string> | undefined, lang, intro);
  const thanksText = mergeLocalized(config.thanks as Record<string, string> | undefined, lang, thanks);
  if (Object.keys(introText).length) next.intro = introText;
  else delete next.intro;
  if (Object.keys(thanksText).length) next.thanks = thanksText;
  else delete next.thanks;
  return { ok: true, config: next };
}

/** Identificativo libero per una domanda nuova: q1, q2… */
export function newFieldId(config: FormConfig): string {
  const used = new Set(config.fields.map((f) => f.id));
  for (let n = 1; n < 100; n++) if (!used.has(`q${n}`)) return `q${n}`;
  return `q${Date.now() % 100000}`;
}

/**
 * Domanda dal modulo dell'editor. Le scelte (una per riga) si abbinano per
 * posizione a quelle già salvate, così le traduzioni restano.
 */
export function questionFromForm(
  form: FormData,
  lang: string,
  previous: FormField | null,
  id: string,
): { ok: true; field: FormField } | { ok: false; error: FormEditorError } {
  const label = get(form, "label");
  if (label.length < 1 || label.length > 80) return { ok: false, error: "errLabel" };
  const type = get(form, "type");
  if (!isFieldType(type)) return { ok: false, error: "errLabel" };
  const field: FormField = {
    id,
    type,
    label: mergeLocalized(previous?.label as Record<string, string> | undefined, lang, label),
  };
  if (form.get("required") === "on") field.required = true;
  if (type === "choice") {
    const lines = get(form, "options")
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length < 2 || lines.length > MAX_FORM_OPTIONS || lines.some((l) => l.length > 60)) return { ok: false, error: "errOptions" };
    const old = previous?.type === "choice" ? (previous.options ?? []) : [];
    field.options = lines.map((line, i) => mergeLocalized(old[i] as Record<string, string> | undefined, lang, line));
  }
  return { ok: true, field };
}

/** Inserisce o sostituisce una domanda; al massimo 12. */
export function putQuestion(config: FormConfig, field: FormField): { ok: true; config: FormConfig } | { ok: false; error: FormEditorError } {
  const index = config.fields.findIndex((f) => f.id === field.id);
  if (index < 0 && config.fields.length >= MAX_FORM_FIELDS) return { ok: false, error: "errFull" };
  const fields = index < 0 ? [...config.fields, field] : config.fields.map((f, i) => (i === index ? field : f));
  return { ok: true, config: { ...config, fields } };
}

/** Sposta una domanda su o giù. */
export function moveQuestion(config: FormConfig, id: string, direction: "up" | "down"): FormConfig {
  const index = config.fields.findIndex((f) => f.id === id);
  const target = direction === "up" ? index - 1 : index + 1;
  if (index < 0 || target < 0 || target >= config.fields.length) return config;
  const fields = [...config.fields];
  [fields[index], fields[target]] = [fields[target], fields[index]];
  return { ...config, fields };
}

/** Toglie una domanda; l'ultima non si toglie (un modulo ha almeno una domanda). */
export function removeQuestion(config: FormConfig, id: string): FormConfig {
  if (config.fields.length <= 1) return config;
  return { ...config, fields: config.fields.filter((f) => f.id !== id) };
}

const EMAIL = /^[^@\s<>"]+@[^@\s<>"]+\.[A-Za-z]{2,}$/;

/** Email di avviso: vuota (nessun avviso) o un indirizzo valido. */
export function readNotifyEmail(form: FormData): { ok: true; email: string | null } | { ok: false; error: FormEditorError } {
  const email = get(form, "notify_email").toLowerCase();
  if (!email) return { ok: true, email: null };
  if (email.length > 254 || !EMAIL.test(email)) return { ok: false, error: "errEmail" };
  return { ok: true, email };
}

/** Riga CSV: virgolette raddoppiate e niente formule (=, +, -, @ all'inizio). */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}
