import { describe, expect, it } from "vitest";

import { AA_GRAPHIC, AA_TEXT, contrastRatio, ensureContrast, readableInk, tileColors } from "@/lib/theme/contrast";
import { SURFACES, themeVariablesForTest } from "@/lib/theme/screen-theme";

// CLAUDE.md, accessibilità: i colori del titolare si correggono in automatico
// se il testo diventa illeggibile (WCAG 2.2 AA).
describe("contrasto (WCAG 2.2 AA)", () => {
  it("calcola i rapporti noti", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrastRatio("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
    expect(contrastRatio("#767676", "#ffffff")).toBeGreaterThanOrEqual(4.5);
  });

  it("lascia invariato un colore già leggibile", () => {
    expect(ensureContrast("#0e7490", "#ffffff")).toBe("#0e7490");
  });

  it("scurisce un giallo chiaro su sfondo chiaro fino a 4,5:1", () => {
    const fixed = ensureContrast("#ffe600", SURFACES.light.background);
    expect(contrastRatio(fixed, SURFACES.light.background)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it("schiarisce un blu scuro su sfondo scuro fino a 4,5:1", () => {
    const fixed = ensureContrast("#1e1b4b", SURFACES.dark.background);
    expect(contrastRatio(fixed, SURFACES.dark.background)).toBeGreaterThanOrEqual(AA_TEXT);
  });

  it("sceglie bianco o quasi nero per il simbolo dell'icona", () => {
    expect(readableInk("#0e7490")).toBe("#ffffff");
    expect(readableInk("#fde047")).toBe("#111827");
  });

  it("corregge lo sfondo dell'icona se nessun simbolo raggiunge 3:1", () => {
    for (const color of ["#808080", "#7f7f7f", "#ff00ff", "#00ff00", "#c2410c"]) {
      const { background, ink } = tileColors(color);
      expect(contrastRatio(background, ink)).toBeGreaterThanOrEqual(AA_GRAPHIC);
    }
  });

  it("il colore del titolare usato come testo è leggibile in chiaro e in scuro", () => {
    for (const accent of ["#ffe600", "#000000", "#ffffff", "#0e7490", "#be185d"]) {
      for (const mode of ["light", "dark"] as const) {
        const vars = themeVariablesForTest(accent, mode);
        const text = vars["--dt-accent-text"] ?? "";
        expect(contrastRatio(text, SURFACES[mode].background)).toBeGreaterThanOrEqual(AA_TEXT);
        expect(contrastRatio(text, SURFACES[mode].surface)).toBeGreaterThanOrEqual(AA_TEXT);
      }
    }
  });

  it("i colori neutri e di stato rispettano 4,5:1", () => {
    for (const mode of ["light", "dark"] as const) {
      const s = SURFACES[mode];
      expect(contrastRatio(s.text, s.background)).toBeGreaterThanOrEqual(AA_TEXT);
      expect(contrastRatio(s.muted, s.background)).toBeGreaterThanOrEqual(AA_TEXT);
      expect(contrastRatio(s.muted, s.surface)).toBeGreaterThanOrEqual(AA_TEXT);
      const vars = themeVariablesForTest("#0e7490", mode);
      expect(contrastRatio(vars["--dt-open"] ?? "", s.background)).toBeGreaterThanOrEqual(AA_TEXT);
      expect(contrastRatio(vars["--dt-closed"] ?? "", s.background)).toBeGreaterThanOrEqual(AA_TEXT);
    }
  });
});
