import { LOCALES, type Locale, type LocalizedText } from "@/lib/i18n/config";

/*
 * Menù dal foglio a celle (T4, R1–R2, docs/PIANO-T4.md). Logica pura, usata
 * nel browser (anteprima prima di confermare) e sul server (stesso controllo
 * prima di salvare). Il foglio arriva come righe di celle: da Excel
 * (read-excel-file) o da CSV (parseCsv).
 *
 * Colonne riconosciute in tutte e 5 le lingue, in qualsiasi ordine:
 * Sezione, Piatto, Descrizione, Prezzo, Allergeni, Disponibile; le
 * traduzioni con la lingua tra parentesi: "Piatto (EN)", "Descrizione (DE)".
 * Ogni errore blocca l'import, con il numero di riga: sugli allergeni non
 * si tira a indovinare.
 */

export type SheetCell = string | number | boolean | Date | null | undefined;

export type MenuItemInput = {
  name: LocalizedText;
  description: LocalizedText;
  price_cents: number | null;
  allergens: number[];
  available: boolean;
};
/** `category`: testo della colonna Categoria (chiave o nome); il database la riconosce. */
export type MenuSectionInput = { name: LocalizedText; category?: string; items: MenuItemInput[] };
export type MenuInput = { sections: MenuSectionInput[] };

export type SheetIssueCode = "price" | "allergen" | "available" | "name" | "tooLong" | "noDish";
export type SheetIssue = { row: number; code: SheetIssueCode; value: string };

export type SheetResult =
  | { ok: true; menu: MenuInput; items: number; languages: Locale[]; issues: [] }
  | { ok: false; error: "noHeader" | "empty" | "tooMany"; issues: SheetIssue[] }
  | { ok: false; error: "issues"; issues: SheetIssue[] };

export type AllergenName = { number: number; key: string; names: LocalizedText };

export const MAX_SECTIONS = 40;
export const MAX_ITEMS = 400;
export const LIMITS = { name: 80, description: 300, section: 80, category: 60 } as const;

type Field = "section" | "category" | "dish" | "description" | "price" | "allergens" | "available";

/** Titoli delle colonne nelle 5 lingue (anche quelli del modello scaricabile). */
export const HEADERS: Record<Field, Record<Locale, string>> = {
  section: { es: "Sección", en: "Section", it: "Sezione", de: "Abschnitt", ru: "Раздел" },
  category: { es: "Categoría", en: "Category", it: "Categoria", de: "Kategorie", ru: "Категория" },
  dish: { es: "Plato", en: "Dish", it: "Piatto", de: "Gericht", ru: "Блюдо" },
  description: { es: "Descripción", en: "Description", it: "Descrizione", de: "Beschreibung", ru: "Описание" },
  price: { es: "Precio", en: "Price", it: "Prezzo", de: "Preis", ru: "Цена" },
  allergens: { es: "Alérgenos", en: "Allergens", it: "Allergeni", de: "Allergene", ru: "Аллергены" },
  available: { es: "Disponible", en: "Available", it: "Disponibile", de: "Verfügbar", ru: "В наличии" },
};

/** Altri nomi che i titolari scrivono spesso. */
const ALIASES: Partial<Record<Field, string[]>> = {
  section: ["seccion", "sezioni", "gruppo"],
  dish: ["nome", "name", "nombre", "plato", "voce", "item", "название"],
  price: ["€", "eur", "euro", "chf", "importe"],
  allergens: ["allergene", "alergenos", "allergen", "аллерген"],
  available: ["disponibilita", "esaurito", "verfugbarkeit"],
};

/** Colonne tradotte (con lingua tra parentesi). */
const TRANSLATABLE: Field[] = ["section", "dish", "description"];

const YES = ["si", "sì", "yes", "y", "ja", "j", "да", "x", "1", "true", "vero", "ok", "✓", "✔"];
const NO = ["no", "n", "nein", "нет", "0", "false", "falso", "esaurito", "agotado", "sold out", "ausverkauft", "-"];

export function normalize(value: string): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ё/g, "е")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

function text(cell: SheetCell): string {
  if (cell === null || cell === undefined) return "";
  if (cell instanceof Date) return cell.toISOString().slice(0, 10);
  return String(cell).replace(/\s+/g, " ").trim();
}

type Column = { field: Field; lang: Locale | null; index: number };

/** Riconosce un titolo di colonna: campo ed eventuale lingua. */
export function headerOf(raw: string): { field: Field; lang: Locale | null } | null {
  const value = normalize(raw);
  if (!value) return null;
  const match = value.match(/^(.*?)[\s(\[]*\b(es|en|it|de|ru)\b[)\]]*$/);
  const candidates: [string, Locale | null][] = [[value, null]];
  if (match && match[1]) candidates.unshift([match[1].trim(), match[2] as Locale]);
  for (const [word, lang] of candidates) {
    for (const field of Object.keys(HEADERS) as Field[]) {
      const names = [...Object.values(HEADERS[field]), ...(ALIASES[field] ?? [])].map(normalize);
      if (names.includes(word)) {
        if (lang && !TRANSLATABLE.includes(field)) return { field, lang: null };
        return { field, lang };
      }
    }
  }
  return null;
}

/** Prezzo in centesimi: "12,50", "12.50", "€ 12", "1.250,00", "12,-". Vuoto = null; illeggibile = NaN. */
export function parsePrice(cell: SheetCell): number | null {
  if (typeof cell === "number") return Number.isFinite(cell) && cell >= 0 ? Math.round(cell * 100) : Number.NaN;
  let value = text(cell)
    .replace(/(€|eur|euro|chf|fr\.?|sfr\.?|\$|£|руб\.?|₽)/gi, "")
    .replace(/[\s\u00a0']/g, "")
    .replace(/[,.]-$/, "");
  if (!value) return null;
  const lastComma = value.lastIndexOf(",");
  const lastDot = value.lastIndexOf(".");
  if (lastComma > -1 && lastDot > -1) {
    // Il separatore decimale è l'ultimo dei due.
    value = lastComma > lastDot ? value.replace(/\./g, "").replace(",", ".") : value.replace(/,/g, "");
  } else if (lastComma > -1) {
    value = /,\d{3}$/.test(value) && value.indexOf(",") !== lastComma ? value.replace(/,/g, "") : value.replace(",", ".");
  }
  if (!/^\d+(\.\d{1,2})?$/.test(value)) return Number.NaN;
  const cents = Math.round(Number.parseFloat(value) * 100);
  return cents <= 10_000_000 ? cents : Number.NaN;
}

/** Allergeni: numeri 1–14 o nomi in una delle 5 lingue, separati da virgola, punto e virgola o barra. */
export function parseAllergens(cell: SheetCell, catalog: AllergenName[]): { numbers: number[]; unknown: string[] } {
  if (typeof cell === "number") {
    return Number.isInteger(cell) && cell >= 1 && cell <= 14 ? { numbers: [cell], unknown: [] } : { numbers: [], unknown: [String(cell)] };
  }
  const value = text(cell);
  const numbers = new Set<number>();
  const unknown: string[] = [];
  if (!value || ["-", "no", "nessuno", "ninguno", "none", "keine", "нет", "0"].includes(normalize(value))) {
    return { numbers: [], unknown: [] };
  }
  for (const token of value.split(/[,;/|+]|\s{2,}/).map((t) => t.trim()).filter(Boolean)) {
    const plain = normalize(token);
    // "1 7 14": numeri separati da spazi.
    if (/^\d{1,2}( \d{1,2})*$/.test(plain)) {
      for (const n of plain.split(" ").map(Number)) {
        if (n >= 1 && n <= 14) numbers.add(n);
        else unknown.push(String(n));
      }
      continue;
    }
    const found = catalog.find(
      (a) => normalize(a.key) === plain || Object.values(a.names).some((name) => name && normalize(name) === plain),
    );
    if (found) numbers.add(found.number);
    else unknown.push(token);
  }
  return { numbers: [...numbers].sort((x, y) => x - y), unknown };
}

/** Disponibile: vuoto = sì. Restituisce null se non si capisce. */
export function parseAvailable(cell: SheetCell): boolean | null {
  if (typeof cell === "boolean") return cell;
  if (typeof cell === "number") return cell !== 0;
  const value = normalize(text(cell));
  if (!value) return true;
  if (YES.map(normalize).includes(value)) return true;
  if (NO.map(normalize).includes(value)) return false;
  return null;
}

/**
 * Dal foglio al menù. `base` è la lingua predefinita del profilo: le
 * colonne senza lingua sono scritte in quella. `fallbackSection` dà il nome
 * alla sezione quando il foglio non ha la colonna Sezione.
 */
export function parseMenuSheet(
  rows: SheetCell[][],
  base: Locale,
  catalog: AllergenName[],
  fallbackSection: LocalizedText,
): SheetResult {
  // Riga dei titoli: la prima, entro le prime 10, che ha la colonna Piatto.
  let headerRow = -1;
  let columns: Column[] = [];
  for (let r = 0; r < Math.min(rows.length, 10); r++) {
    const found = (rows[r] ?? [])
      .map((cell, index) => {
        const header = headerOf(text(cell));
        return header ? { ...header, index } : null;
      })
      .filter((c): c is Column => c !== null);
    if (found.some((c) => c.field === "dish")) {
      headerRow = r;
      columns = found;
      break;
    }
  }
  if (headerRow < 0) return { ok: false, error: "noHeader", issues: [] };

  const col = (field: Field, lang: Locale | null) => columns.find((c) => c.field === field && (c.lang ?? base) === (lang ?? base));
  const languages = [base, ...LOCALES.filter((l) => l !== base && columns.some((c) => c.lang === l))];

  const sections: MenuSectionInput[] = [];
  const issues: SheetIssue[] = [];
  let current: MenuSectionInput | null = null;
  let items = 0;

  const localizedFrom = (row: SheetCell[], field: Field, max: number, rowNumber: number): LocalizedText => {
    const out: LocalizedText = {};
    for (const lang of languages) {
      const c = col(field, lang);
      const value = c ? text(row[c.index]) : "";
      if (!value) continue;
      if (Array.from(value).length > max) issues.push({ row: rowNumber, code: "tooLong", value: value.slice(0, 40) });
      out[lang] = Array.from(value).slice(0, max).join("");
    }
    return out;
  };

  for (let r = headerRow + 1; r < rows.length; r++) {
    const row = rows[r] ?? [];
    const rowNumber = r + 1;
    if (row.every((cell) => text(cell) === "")) continue;

    const sectionName = localizedFrom(row, "section", LIMITS.section, rowNumber);
    if (sectionName[base] || Object.keys(sectionName).length) {
      const sameAsCurrent = current && current.name[base] && sectionName[base] && normalize(current.name[base]!) === normalize(sectionName[base]!);
      if (!sameAsCurrent) {
        current = { name: sectionName[base] ? sectionName : { ...sectionName, [base]: Object.values(sectionName)[0] }, items: [] };
        sections.push(current);
      } else if (current) {
        current.name = { ...sectionName, ...current.name };
      }
    }

    // Categoria (facoltativa): la prima scritta in una sezione vale per tutta la sezione.
    const categoryCell = col("category", null);
    const category = categoryCell ? Array.from(text(row[categoryCell.index])).slice(0, LIMITS.category).join("") : "";
    if (category && current && !current.category) current.category = category;

    const name = localizedFrom(row, "dish", LIMITS.name, rowNumber);
    const description = localizedFrom(row, "description", LIMITS.description, rowNumber);
    const priceCell = col("price", null);
    const allergenCell = col("allergens", null);
    const availableCell = col("available", null);
    const hasDetails =
      Object.keys(description).length > 0 ||
      (priceCell && text(row[priceCell.index]) !== "") ||
      (allergenCell && text(row[allergenCell.index]) !== "");

    if (!name[base]) {
      if (Object.keys(name).length) {
        issues.push({ row: rowNumber, code: "name", value: Object.values(name)[0] ?? "" });
        continue;
      }
      // Riga con solo la sezione: va bene. Riga con prezzo o descrizione ma senza piatto: errore.
      if (hasDetails) issues.push({ row: rowNumber, code: "noDish", value: "" });
      continue;
    }

    const price = priceCell ? parsePrice(row[priceCell.index]) : null;
    if (price !== null && Number.isNaN(price)) issues.push({ row: rowNumber, code: "price", value: text(row[priceCell!.index]) });
    const allergens = allergenCell ? parseAllergens(row[allergenCell.index], catalog) : { numbers: [], unknown: [] };
    for (const value of allergens.unknown) issues.push({ row: rowNumber, code: "allergen", value });
    const available = availableCell ? parseAvailable(row[availableCell.index]) : true;
    if (available === null) issues.push({ row: rowNumber, code: "available", value: text(row[availableCell!.index]) });

    if (!current) {
      current = { name: fallbackSection, ...(category ? { category } : {}), items: [] };
      sections.push(current);
    }
    current.items.push({
      name,
      description,
      price_cents: price === null || Number.isNaN(price) ? null : price,
      allergens: allergens.numbers,
      available: available ?? true,
    });
    items++;
  }

  const filled = sections.filter((s) => s.items.length > 0);
  if (issues.length) return { ok: false, error: "issues", issues: issues.slice(0, 50) };
  if (items === 0) return { ok: false, error: "empty", issues: [] };
  if (filled.length > MAX_SECTIONS || items > MAX_ITEMS) return { ok: false, error: "tooMany", issues: [] };
  return { ok: true, menu: { sections: filled }, items, languages, issues: [] };
}

/**
 * CSV con separatore automatico (; di Excel in Europa, virgola, tab),
 * virgolette e a capo dentro le celle.
 */
export function parseCsv(input: string): string[][] {
  const textValue = input.replace(/^\uFEFF/, "");
  const firstLine = textValue.split(/\r?\n/, 1)[0] ?? "";
  const counts = [";", ",", "\t"].map((sep) => [sep, firstLine.split(sep).length - 1] as const);
  const separator = counts.sort((a, b) => b[1] - a[1])[0]![1] > 0 ? counts[0]![0] : ",";

  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < textValue.length; i++) {
    const ch = textValue[i]!;
    if (quoted) {
      if (ch === '"') {
        if (textValue[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === separator) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && textValue[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/** Controllo finale lato server di un menù già letto (stessi limiti del database). */
export function isValidMenuInput(value: unknown): value is MenuInput {
  if (!value || typeof value !== "object") return false;
  const sections = (value as MenuInput).sections;
  if (!Array.isArray(sections) || sections.length > MAX_SECTIONS) return false;
  let items = 0;
  const okText = (t: unknown, max: number, required: boolean) =>
    !!t &&
    typeof t === "object" &&
    Object.entries(t).every(([k, v]) => (LOCALES as readonly string[]).includes(k) && typeof v === "string" && v.length >= 1 && Array.from(v).length <= max) &&
    (!required || Object.keys(t).length > 0);
  for (const s of sections) {
    if (!okText(s?.name, LIMITS.section, true) || !Array.isArray(s.items)) return false;
    if (s.category !== undefined && (typeof s.category !== "string" || Array.from(s.category).length > LIMITS.category)) return false;
    for (const i of s.items) {
      items++;
      if (!okText(i?.name, LIMITS.name, true) || !okText(i.description ?? {}, LIMITS.description, false)) return false;
      if (i.price_cents !== null && !(Number.isInteger(i.price_cents) && i.price_cents >= 0 && i.price_cents <= 10_000_000)) return false;
      if (!Array.isArray(i.allergens) || !i.allergens.every((n) => Number.isInteger(n) && n >= 1 && n <= 14)) return false;
      if (typeof i.available !== "boolean") return false;
    }
  }
  return items <= MAX_ITEMS;
}
