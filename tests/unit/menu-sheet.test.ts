import { describe, expect, it } from "vitest";

import {
  headerOf,
  isValidMenuInput,
  parseAllergens,
  parseAvailable,
  parseCsv,
  parseMenuSheet,
  parsePrice,
  type AllergenName,
} from "@/lib/menu/sheet";

// T4: menù dal foglio a celle (R1, R2). Ogni dubbio blocca l'import con il numero di riga.

const catalog: AllergenName[] = [
  { number: 1, key: "gluten", names: { es: "Gluten", en: "Gluten", it: "Glutine", de: "Gluten", ru: "Глютен" } },
  { number: 3, key: "eggs", names: { es: "Huevos", en: "Eggs", it: "Uova", de: "Eier", ru: "Яйца" } },
  { number: 7, key: "milk", names: { es: "Lácteos", en: "Milk", it: "Latte", de: "Milch", ru: "Молоко" } },
  { number: 8, key: "nuts", names: { es: "Frutos de cáscara", en: "Tree nuts", it: "Frutta a guscio", de: "Schalenfrüchte", ru: "Орехи" } },
  { number: 14, key: "molluscs", names: { es: "Moluscos", en: "Molluscs", it: "Molluschi", de: "Weichtiere", ru: "Моллюски" } },
];
const fallback = { it: "Menù" };

describe("titoli delle colonne", () => {
  it("riconosce i titoli nelle 5 lingue, con o senza lingua tra parentesi", () => {
    expect(headerOf("Piatto")).toEqual({ field: "dish", lang: null });
    expect(headerOf("PLATO")).toEqual({ field: "dish", lang: null });
    expect(headerOf("Descripción")).toEqual({ field: "description", lang: null });
    expect(headerOf("Dish (EN)")).toEqual({ field: "dish", lang: "en" });
    expect(headerOf("Блюдо (RU)")).toEqual({ field: "dish", lang: "ru" });
    expect(headerOf("Beschreibung DE")).toEqual({ field: "description", lang: "de" });
    expect(headerOf("Цена")).toEqual({ field: "price", lang: null });
    expect(headerOf("Note")).toBeNull();
  });
});

describe("prezzi, allergeni, disponibilità", () => {
  it("legge i prezzi scritti come li scrive un titolare", () => {
    expect(parsePrice(12.5)).toBe(1250);
    expect(parsePrice("12,50")).toBe(1250);
    expect(parsePrice("12.50 €")).toBe(1250);
    expect(parsePrice("€ 9")).toBe(900);
    expect(parsePrice("1.250,00")).toBe(125000);
    expect(parsePrice("1,250.00")).toBe(125000);
    expect(parsePrice("12,-")).toBe(1200);
    expect(parsePrice("CHF 18.90")).toBe(1890);
    expect(parsePrice("")).toBeNull();
    expect(parsePrice("secondo peso")).toBeNaN();
    expect(parsePrice(-3)).toBeNaN();
  });

  it("allergeni per numero o per nome in qualsiasi lingua; quelli sconosciuti si segnalano", () => {
    expect(parseAllergens("1, 7", catalog)).toEqual({ numbers: [1, 7], unknown: [] });
    expect(parseAllergens("1 7 14", catalog)).toEqual({ numbers: [1, 7, 14], unknown: [] });
    expect(parseAllergens(3, catalog)).toEqual({ numbers: [3], unknown: [] });
    expect(parseAllergens("glutine; latte / Frutta a guscio", catalog)).toEqual({ numbers: [1, 7, 8], unknown: [] });
    expect(parseAllergens("Milk, Молоко", catalog)).toEqual({ numbers: [7], unknown: [] });
    expect(parseAllergens("", catalog)).toEqual({ numbers: [], unknown: [] });
    expect(parseAllergens("-", catalog)).toEqual({ numbers: [], unknown: [] });
    expect(parseAllergens("1, pepe", catalog)).toEqual({ numbers: [1], unknown: ["pepe"] });
    expect(parseAllergens("15", catalog).unknown).toEqual(["15"]);
  });

  it("disponibile: vuoto è sì, le parole comuni nelle 5 lingue", () => {
    expect(parseAvailable("")).toBe(true);
    expect(parseAvailable("Sì")).toBe(true);
    expect(parseAvailable("ja")).toBe(true);
    expect(parseAvailable("NO")).toBe(false);
    expect(parseAvailable("нет")).toBe(false);
    expect(parseAvailable("esaurito")).toBe(false);
    expect(parseAvailable(false)).toBe(false);
    expect(parseAvailable("forse")).toBeNull();
  });
});

describe("dal foglio al menù", () => {
  const rows = [
    ["Menù del ristorante"],
    [],
    ["Sezione", "Piatto", "Descrizione", "Prezzo", "Allergeni", "Disponibile", "Piatto (EN)", "Descrizione (EN)", "Sezione (EN)"],
    ["Antipasti", "Bruschetta", "Pane e pomodoro", "6,50", "1", "", "Bruschetta", "Bread and tomato", "Starters"],
    ["", "Frittura di calamari", "", 12, "1, 14", "no", "Fried squid", "", ""],
    [],
    ["Dolci", "", "", "", "", "", "", "", "Desserts"],
    ["", "Tiramisù", "Fatto in casa", "5", "uova, latte", "sì", "", "", ""],
  ];

  it("legge sezioni, piatti e traduzioni; la sezione vale per le righe sotto", () => {
    const result = parseMenuSheet(rows, "it", catalog, fallback);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.items).toBe(3);
    expect(result.languages).toEqual(["it", "en"]);
    const [antipasti, dolci] = result.menu.sections;
    expect(antipasti!.name).toEqual({ it: "Antipasti", en: "Starters" });
    expect(antipasti!.items[0]).toEqual({
      name: { it: "Bruschetta", en: "Bruschetta" },
      description: { it: "Pane e pomodoro", en: "Bread and tomato" },
      price_cents: 650,
      allergens: [1],
      available: true,
    });
    expect(antipasti!.items[1]).toMatchObject({ name: { it: "Frittura di calamari", en: "Fried squid" }, price_cents: 1200, allergens: [1, 14], available: false });
    expect(dolci!.name).toEqual({ it: "Dolci", en: "Desserts" });
    expect(dolci!.items[0]).toMatchObject({ allergens: [3, 7], price_cents: 500 });
    expect(isValidMenuInput(result.menu)).toBe(true);
  });

  it("senza colonna Sezione tutto finisce in una sezione unica", () => {
    const result = parseMenuSheet([["Plato", "Precio"], ["Paella", "14"]], "es", catalog, { es: "Carta" });
    expect(result.ok && result.menu.sections[0]!.name).toEqual({ es: "Carta" });
  });

  it("gli errori bloccano l'import e dicono la riga (prezzo, allergene, disponibile, piatto mancante)", () => {
    const result = parseMenuSheet(
      [
        ["Piatto", "Prezzo", "Allergeni", "Disponibile", "Descrizione"],
        ["Pizza", "S.Q.", "1", "", ""],
        ["Pasta", "10", "glutine, pepe", "", ""],
        ["Vino", "5", "", "forse", ""],
        ["", "8", "", "", "Senza nome"],
      ],
      "it",
      catalog,
      fallback,
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toBe("issues");
    expect(result.issues).toEqual([
      { row: 2, code: "price", value: "S.Q." },
      { row: 3, code: "allergen", value: "pepe" },
      { row: 4, code: "available", value: "forse" },
      { row: 5, code: "noDish", value: "" },
    ]);
  });

  it("foglio senza titoli o vuoto", () => {
    expect(parseMenuSheet([["a", "b"], ["c", "d"]], "it", catalog, fallback)).toMatchObject({ ok: false, error: "noHeader" });
    expect(parseMenuSheet([["Piatto", "Prezzo"]], "it", catalog, fallback)).toMatchObject({ ok: false, error: "empty" });
  });

  it("il russo resta in cirillico", () => {
    const result = parseMenuSheet([["Раздел", "Блюдо", "Цена"], ["Супы", "Борщ", "7,90"]], "ru", catalog, { ru: "Меню" });
    expect(result.ok && result.menu.sections[0]).toEqual({ name: { ru: "Супы" }, items: [expect.objectContaining({ name: { ru: "Борщ" }, price_cents: 790 })] });
  });
});

describe("CSV", () => {
  it("separatore di Excel in Europa (;), virgolette e a capo nelle celle", () => {
    expect(parseCsv('\uFEFFPiatto;Prezzo;Descrizione\r\nPizza;"8,50";"Pomodoro; mozzarella"\nPasta;9;"Due\nrighe"')).toEqual([
      ["Piatto", "Prezzo", "Descrizione"],
      ["Pizza", "8,50", "Pomodoro; mozzarella"],
      ["Pasta", "9", "Due\nrighe"],
    ]);
    expect(parseCsv('Dish,Price\n"Fish, chips",12')).toEqual([
      ["Dish", "Price"],
      ["Fish, chips", "12"],
    ]);
  });
});

describe("controllo sul server", () => {
  it("rifiuta menù manomessi", () => {
    expect(isValidMenuInput({ sections: [{ name: { it: "A" }, items: [{ name: { it: "B" }, description: {}, price_cents: 100, allergens: [15], available: true }] }] })).toBe(false);
    expect(isValidMenuInput({ sections: [{ name: { xx: "A" }, items: [] }] })).toBe(false);
    expect(isValidMenuInput({ sections: [{ name: { it: "A" }, items: [{ name: { it: "B" }, description: {}, price_cents: -1, allergens: [], available: true }] }] })).toBe(false);
    expect(isValidMenuInput(null)).toBe(false);
  });
});

describe("modelli da scaricare (public/modelli)", () => {
  it("ogni modello Excel e CSV si rilegge senza errori nella sua lingua", async () => {
    const { readFileSync } = await import("node:fs");
    const { readSheet } = await import("read-excel-file/node");
    for (const lang of ["es", "en", "it", "de", "ru"] as const) {
      const fromXlsx = parseMenuSheet((await readSheet(`public/modelli/menu-${lang}.xlsx`)) as never, lang, catalog, { [lang]: "M" });
      const fromCsv = parseMenuSheet(parseCsv(readFileSync(`public/modelli/menu-${lang}.csv`, "utf8")), lang, catalog, { [lang]: "M" });
      expect(fromXlsx.ok, `${lang}.xlsx`).toBe(true);
      expect(fromCsv, `${lang}.csv`).toEqual(fromXlsx);
      if (fromXlsx.ok) {
        expect(fromXlsx.items).toBe(3);
        // Categoria facoltativa: scritta solo sulla sezione dei dolci (R1).
        expect(fromXlsx.menu.sections.map((s) => s.category ?? null)).toEqual([null, expect.any(String)]);
      }
    }
  });
});

describe("colonna Categoria", () => {
  it("la prima categoria di una sezione vale per tutta la sezione; non è più un sinonimo di Sezione", () => {
    const result = parseMenuSheet(
      [
        ["Sezione", "Categoria", "Piatto"],
        ["Della casa", "Dolci", "Tiramisù"],
        ["", "Vini", "Panna cotta"],
        ["Birre", "", "Bionda"],
      ],
      "it",
      catalog,
      { it: "M" },
    );
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.menu.sections.map((s) => [s.name.it, s.category ?? null])).toEqual([["Della casa", "Dolci"], ["Birre", null]]);
      expect(isValidMenuInput(result.menu)).toBe(true);
    }
    expect(isValidMenuInput({ sections: [{ name: { it: "A" }, category: "x".repeat(61), items: [] }] })).toBe(false);
  });
});
