import { describe, expect, it } from "vitest";

import { bestYearlySaving, formatPrice, parsePlans, planCurrencies } from "@/lib/site/plans";

// Piani del sito (decisione di Eros del 2026-12-24): lettura sicura e formato.
describe("piani del sito", () => {
  const raw = [
    { key: "free", maxProfiles: 1, contactOnly: false, prices: [] },
    { key: "pro", maxProfiles: 1, contactOnly: false, prices: [{ currency: "EUR", yearly: 1000, monthly: 1200 }, { currency: "CHF", yearly: 1100, monthly: 1300 }] },
    { key: "business", maxProfiles: 3, contactOnly: false, prices: [{ currency: "EUR", yearly: 1200, monthly: 1500 }] },
    { key: "enterprise", maxProfiles: null, contactOnly: true, prices: [] },
    { key: "sconosciuto", prices: [] },
    { key: "pro2", prices: "no" },
  ];

  it("scarta piani sconosciuti e prezzi non validi", () => {
    const plans = parsePlans([...raw, { key: "free", prices: [{ currency: "eur", yearly: -1, monthly: 2 }] }]);
    expect(plans.map((p) => p.key)).toEqual(["free", "pro", "business", "enterprise", "free"]);
    expect(plans[4]?.prices).toEqual([]);
    expect(plans[3]).toMatchObject({ maxProfiles: null, contactOnly: true });
    expect(parsePlans(null)).toEqual([]);
  });

  it("valute con EUR per prima e risparmio annuale più alto", () => {
    const plans = parsePlans(raw);
    expect(planCurrencies(plans)).toEqual(["EUR", "CHF"]);
    expect(bestYearlySaving(plans, "EUR")).toBe(20);
    expect(bestYearlySaving(plans, "USD")).toBe(0);
  });

  it("prezzi senza decimali inutili, nella lingua della pagina", () => {
    expect(formatPrice(1000, "EUR", "it").replace(/\s/g, " ")).toBe("10 €");
    expect(formatPrice(1250, "EUR", "en")).toBe("€12.50");
    expect(formatPrice(1000, "CHF", "de").replace(/\s/g, " ")).toBe("10 CHF");
  });
});
