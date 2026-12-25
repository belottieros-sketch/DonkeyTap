#!/usr/bin/env node
/*
 * Modelli del menù da compilare (T4): public/modelli/menu-{lingua}.xlsx e
 * .csv. Primo foglio "Menù" con titoli, esempi (da sostituire) e colonne
 * per le traduzioni; secondo foglio "Istruzioni" in 5 passaggi; terzo con i
 * 14 allergeni numerati. La colonna Categoria è facoltativa: vuota, il
 * database la indovina dal nome della sezione (menu_categories). I titoli sono gli stessi che
 * src/lib/menu/sheet.ts riconosce (HEADERS); i nomi degli allergeni sono
 * quelli della migrazione …_t4_menus.sql.
 *
 * Uso: npm run menu:templates (serve il comando `zip`).
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const out = path.join(root, "public", "modelli");
const LANGS = ["es", "en", "it", "de", "ru"];

const HEADERS = {
  section: { es: "Sección", en: "Section", it: "Sezione", de: "Abschnitt", ru: "Раздел" },
  category: { es: "Categoría", en: "Category", it: "Categoria", de: "Kategorie", ru: "Категория" },
  dish: { es: "Plato", en: "Dish", it: "Piatto", de: "Gericht", ru: "Блюдо" },
  description: { es: "Descripción", en: "Description", it: "Descrizione", de: "Beschreibung", ru: "Описание" },
  price: { es: "Precio", en: "Price", it: "Prezzo", de: "Preis", ru: "Цена" },
  allergens: { es: "Alérgenos", en: "Allergens", it: "Allergeni", de: "Allergene", ru: "Аллергены" },
  available: { es: "Disponible", en: "Available", it: "Disponibile", de: "Verfügbar", ru: "В наличии" },
};

const SHEET_NAMES = {
  menu: { es: "Carta", en: "Menu", it: "Menù", de: "Speisekarte", ru: "Меню" },
  allergens: { es: "Alérgenos", en: "Allergens", it: "Allergeni", de: "Allergene", ru: "Аллергены" },
  help: { es: "Instrucciones", en: "Instructions", it: "Istruzioni", de: "Anleitung", ru: "Инструкция" },
  number: { es: "Número", en: "Number", it: "Numero", de: "Nummer", ru: "Номер" },
  name: { es: "Alérgeno", en: "Allergen", it: "Allergene", de: "Allergen", ru: "Аллерген" },
  hint: {
    es: "Escribe los números en la columna Alérgenos, separados por comas (ej. 1, 7).",
    en: "Write the numbers in the Allergens column, separated by commas (e.g. 1, 7).",
    it: "Scrivi i numeri nella colonna Allergeni, separati da virgole (es. 1, 7).",
    de: "Schreibe die Nummern in die Spalte Allergene, durch Kommas getrennt (z. B. 1, 7).",
    ru: "Укажите номера в столбце «Аллергены» через запятую (например, 1, 7).",
  },
};

// Foglio "Istruzioni": un titolo e 5 passaggi semplici.
const HELP = {
  es: ["Cómo rellenar la carta", "1. Una fila por plato. Escribe la sección solo en la primera fila de cada sección.", "2. Precio con coma o punto (12,50). Vacío = sin precio.", "3. Alérgenos: los números de la hoja Alérgenos, separados por comas (1, 7).", "4. Categoría (opcional): Pizzas, Postres, Vinos… Decide el dibujo de la sección. Si la dejas vacía, la deducimos del nombre de la sección.", "5. Las columnas (EN), (DE)… son traducciones: rellena solo las que necesites. Guarda el archivo y súbelo en la página de la carta.", "", "Las filas de ejemplo de la hoja Carta se borran o se sustituyen."],
  en: ["How to fill in the menu", "1. One row per dish. Write the section only on the first row of each section.", "2. Price with a comma or a dot (12.50). Empty = no price.", "3. Allergens: the numbers from the Allergens sheet, separated by commas (1, 7).", "4. Category (optional): Pizzas, Desserts, Wines… It sets the section drawing. Leave it empty and we work it out from the section name.", "5. The (ES), (DE)… columns are translations: fill in only the ones you need. Save the file and upload it on the menu page.", "", "Delete or replace the sample rows in the Menu sheet."],
  it: ["Come compilare il menù", "1. Una riga per piatto. Scrivi la sezione solo sulla prima riga di ogni sezione.", "2. Prezzo con la virgola o il punto (12,50). Vuoto = senza prezzo.", "3. Allergeni: i numeri del foglio Allergeni, separati da virgole (1, 7).", "4. Categoria (facoltativa): Pizze, Dolci, Vini… Decide il disegno della sezione. Se la lasci vuota, la ricaviamo dal nome della sezione.", "5. Le colonne (EN), (DE)… sono le traduzioni: compila solo quelle che ti servono. Salva il file e caricalo nella pagina del menù.", "", "Le righe d'esempio del foglio Menù vanno cancellate o sostituite."],
  de: ["So füllen Sie die Speisekarte aus", "1. Eine Zeile pro Gericht. Den Abschnitt nur in die erste Zeile jedes Abschnitts schreiben.", "2. Preis mit Komma oder Punkt (12,50). Leer = ohne Preis.", "3. Allergene: die Nummern aus dem Blatt Allergene, durch Kommas getrennt (1, 7).", "4. Kategorie (optional): Pizzen, Desserts, Weine … Sie bestimmt die Zeichnung des Abschnitts. Bleibt sie leer, leiten wir sie aus dem Abschnittsnamen ab.", "5. Die Spalten (EN), (ES) … sind Übersetzungen: Füllen Sie nur die aus, die Sie brauchen. Datei speichern und auf der Seite der Speisekarte hochladen.", "", "Die Beispielzeilen im Blatt Speisekarte löschen oder ersetzen."],
  ru: ["Как заполнить меню", "1. Одна строка — одно блюдо. Раздел пишите только в первой строке каждого раздела.", "2. Цена с запятой или точкой (12,50). Пусто — без цены.", "3. Аллергены: номера из листа «Аллергены» через запятую (1, 7).", "4. Категория (необязательно): Пицца, Десерты, Вина… Она задаёт рисунок раздела. Если оставить пустой, мы определим её по названию раздела.", "5. Столбцы (EN), (ES)… — переводы: заполняйте только нужные. Сохраните файл и загрузите его на странице меню.", "", "Примеры в листе «Меню» удалите или замените."],
};

const ALLERGENS = [
  { es: "Gluten", en: "Gluten", it: "Glutine", de: "Gluten", ru: "Глютен" },
  { es: "Crustáceos", en: "Crustaceans", it: "Crostacei", de: "Krebstiere", ru: "Ракообразные" },
  { es: "Huevos", en: "Eggs", it: "Uova", de: "Eier", ru: "Яйца" },
  { es: "Pescado", en: "Fish", it: "Pesce", de: "Fisch", ru: "Рыба" },
  { es: "Cacahuetes", en: "Peanuts", it: "Arachidi", de: "Erdnüsse", ru: "Арахис" },
  { es: "Soja", en: "Soy", it: "Soia", de: "Soja", ru: "Соя" },
  { es: "Lácteos", en: "Milk", it: "Latte", de: "Milch", ru: "Молоко" },
  { es: "Frutos de cáscara", en: "Tree nuts", it: "Frutta a guscio", de: "Schalenfrüchte", ru: "Орехи" },
  { es: "Apio", en: "Celery", it: "Sedano", de: "Sellerie", ru: "Сельдерей" },
  { es: "Mostaza", en: "Mustard", it: "Senape", de: "Senf", ru: "Горчица" },
  { es: "Sésamo", en: "Sesame", it: "Sesamo", de: "Sesam", ru: "Кунжут" },
  { es: "Sulfitos", en: "Sulphites", it: "Solfiti", de: "Sulfite", ru: "Сульфиты" },
  { es: "Altramuces", en: "Lupin", it: "Lupini", de: "Lupinen", ru: "Люпин" },
  { es: "Moluscos", en: "Molluscs", it: "Molluschi", de: "Weichtiere", ru: "Моллюски" },
];

// Esempi (da sostituire): sezione, piatto, descrizione, prezzo, allergeni, disponibile.
// La categoria d'esempio è scritta solo sui dolci: per gli antipasti la si ricava dal nome.
const EXAMPLE_CATEGORY = { es: "Postres", en: "Desserts", it: "Dolci", de: "Desserts", ru: "Десерты" };
const YES = { es: "sí", en: "yes", it: "sì", de: "ja", ru: "да" };
const NO = { es: "no", en: "no", it: "no", de: "nein", ru: "нет" };
const EXAMPLES = {
  es: [["Entrantes", "Croquetas de jamón", "6 unidades", 7.5, "1, 3, 7"], ["", "Papas arrugadas", "Con mojo rojo y verde", 5, ""], ["Postres", "Quesillo", "Casero", 4.5, "3, 7"]],
  en: [["Starters", "Garlic prawns", "Sizzling in olive oil", 9.5, "2"], ["", "Green salad", "", 6, ""], ["Desserts", "Cheesecake", "Homemade", 5.5, "1, 3, 7"]],
  it: [["Antipasti", "Bruschetta", "Pane, pomodoro e basilico", 6.5, "1"], ["", "Frittura di calamari", "", 12, "1, 14"], ["Dolci", "Tiramisù", "Fatto in casa", 5, "3, 7"]],
  de: [["Vorspeisen", "Kürbissuppe", "Mit Kernöl", 6.5, "9"], ["", "Gemischter Salat", "", 5.5, ""], ["Desserts", "Apfelstrudel", "Mit Vanillesoße", 6, "1, 3, 7"]],
  ru: [["Закуски", "Брускетта", "Хлеб, помидоры и базилик", 6.5, "1"], ["", "Салат", "", 6, ""], ["Десерты", "Тирамису", "Домашний", 5, "3, 7"]],
};
// Traduzione d'esempio del primo piatto, per mostrare le colonne delle lingue.
const EXAMPLE_TRANSLATION = {
  es: ["en", "Starters", "Ham croquettes", "6 pieces"],
  en: ["es", "Entrantes", "Gambas al ajillo", "En aceite de oliva"],
  it: ["en", "Starters", "Bruschetta", "Bread, tomato and basil"],
  de: ["en", "Starters", "Pumpkin soup", "With pumpkin seed oil"],
  ru: ["en", "Starters", "Bruschetta", "Bread, tomato and basil"],
};

function rowsFor(lang) {
  const others = LANGS.filter((l) => l !== lang);
  const header = [
    HEADERS.section[lang], HEADERS.category[lang], HEADERS.dish[lang], HEADERS.description[lang], HEADERS.price[lang], HEADERS.allergens[lang], HEADERS.available[lang],
    ...others.flatMap((l) => [`${HEADERS.section[lang]} (${l.toUpperCase()})`, `${HEADERS.dish[lang]} (${l.toUpperCase()})`, `${HEADERS.description[lang]} (${l.toUpperCase()})`]),
  ];
  const [tLang, tSection, tDish, tDesc] = EXAMPLE_TRANSLATION[lang];
  const rows = EXAMPLES[lang].map((ex, i) => {
    const [section, ...rest] = ex;
    const row = [section, i === 2 ? EXAMPLE_CATEGORY[lang] : "", ...rest, i === 1 ? NO[lang] : YES[lang], ...others.flatMap(() => ["", "", ""])];
    if (i === 0) {
      const at = 7 + others.indexOf(tLang) * 3;
      row[at] = tSection;
      row[at + 1] = tDish;
      row[at + 2] = tDesc;
    }
    return row;
  });
  return [header, ...rows];
}

const esc = (v) => String(v).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const colName = (i) => (i < 26 ? String.fromCharCode(65 + i) : String.fromCharCode(64 + Math.floor(i / 26)) + String.fromCharCode(65 + (i % 26)));

function sheetXml(rows, widths, boldFirst) {
  const cols = widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");
  const body = rows
    .map((row, r) => {
      const cells = row
        .map((v, c) => {
          if (v === "" || v === null || v === undefined) return "";
          const ref = `${colName(c)}${r + 1}`;
          const style = boldFirst && r === 0 ? ' s="1"' : "";
          if (typeof v === "number") return `<c r="${ref}"${style}><v>${v}</v></c>`;
          return `<c r="${ref}" t="inlineStr"${style}><is><t xml:space="preserve">${esc(v)}</t></is></c>`;
        })
        .join("");
      return `<row r="${r + 1}">${cells}</row>`;
    })
    .join("");
  const freeze = boldFirst
    ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>'
    : "";
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">${freeze}<cols>${cols}</cols><sheetData>${body}</sheetData></worksheet>`;
}

function xlsx(lang, file) {
  const dir = mkdtempSync(path.join(tmpdir(), "menu-xlsx-"));
  const put = (name, content) => {
    mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    writeFileSync(path.join(dir, name), content);
  };
  const rows = rowsFor(lang);
  const legend = [
    [SHEET_NAMES.number[lang], SHEET_NAMES.name[lang]],
    ...ALLERGENS.map((a, i) => [i + 1, a[lang]]),
    [],
    [SHEET_NAMES.hint[lang]],
  ];
  put("[Content_Types].xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet3.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`);
  put("_rels/.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`);
  put("xl/workbook.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="${esc(SHEET_NAMES.menu[lang])}" sheetId="1" r:id="rId1"/><sheet name="${esc(SHEET_NAMES.help[lang])}" sheetId="2" r:id="rId2"/><sheet name="${esc(SHEET_NAMES.allergens[lang])}" sheetId="3" r:id="rId4"/></sheets></workbook>`);
  put("xl/_rels/workbook.xml.rels", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId4" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet3.xml"/></Relationships>`);
  put("xl/styles.xml", `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFFF2CC"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs></styleSheet>`);
  put("xl/worksheets/sheet1.xml", sheetXml(rows, [18, 16, 28, 36, 10, 14, 12, ...Array(12).fill(22)], true));
  put("xl/worksheets/sheet2.xml", sheetXml(HELP[lang].map((line) => [line]), [110], true));
  put("xl/worksheets/sheet3.xml", sheetXml(legend, [10, 28], true));
  rmSync(file, { force: true });
  execFileSync("zip", ["-q", "-X", "-r", file, "[Content_Types].xml", "_rels", "xl"], { cwd: dir });
  rmSync(dir, { recursive: true, force: true });
}

function csv(lang, file) {
  const cell = (v) => {
    const s = typeof v === "number" ? String(v).replace(".", ",") : String(v ?? "");
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  writeFileSync(file, "\uFEFF" + rowsFor(lang).map((r) => r.map(cell).join(";")).join("\r\n") + "\r\n");
}

mkdirSync(out, { recursive: true });
for (const lang of LANGS) {
  xlsx(lang, path.join(out, `menu-${lang}.xlsx`));
  csv(lang, path.join(out, `menu-${lang}.csv`));
}
console.log(`Modelli scritti in ${path.relative(root, out)}/`);
