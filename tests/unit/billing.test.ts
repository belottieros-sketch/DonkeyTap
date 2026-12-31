import { describe, expect, it } from "vitest";

import { invoiceTotals, linesFromForm, money, parseCents, parseOverview, periodRange, pickCustomerFilter, pickDashPeriod } from "@/lib/billing";

/* Panoramica del proprietario (docs/PIANO-PANORAMICA.md): calcoli puri. */

describe("billing", () => {
  it("sceglie periodo e filtro solo tra quelli ammessi", () => {
    expect(pickDashPeriod("year")).toBe("year");
    expect(pickDashPeriod("x")).toBe("month");
    expect(pickCustomerFilter("paying")).toBe("paying");
    expect(pickCustomerFilter(["paying"])).toBe("all");
  });

  it("calcola i periodi in UTC", () => {
    const today = new Date("2026-12-31T23:30:00Z");
    expect(periodRange("month", today)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
    expect(periodRange("30", today)).toEqual({ from: "2026-12-02", to: "2026-12-31" });
    expect(periodRange("year", today)).toEqual({ from: "2026-01-01", to: "2026-12-31" });
    expect(periodRange("all", today).from).toBe("2020-01-01");
  });

  it("legge gli importi con virgola o punto, senza negativi se non ammessi", () => {
    expect(parseCents("12,5")).toBe(1250);
    expect(parseCents("120.00")).toBe(12000);
    expect(parseCents("-5")).toBeNull();
    expect(parseCents("-5", true)).toBe(-500);
    expect(parseCents("1.234")).toBeNull();
    expect(parseCents("abc")).toBeNull();
  });

  it("legge le righe della fattura e salta quelle vuote", () => {
    const form = new FormData();
    form.set("d0", "Piano Pro, 12 mesi");
    form.set("q0", "1");
    form.set("p0", "120");
    form.set("d1", "");
    form.set("p1", "");
    form.set("d2", "Sconto");
    form.set("p2", "-20");
    expect(linesFromForm(form)).toEqual([
      { description: "Piano Pro, 12 mesi", quantity: 1, unit_cents: 12000 },
      { description: "Sconto", quantity: 1, unit_cents: -2000 },
    ]);
    const bad = new FormData();
    bad.set("d0", "Senza prezzo");
    expect(linesFromForm(bad)).toBeNull();
    expect(linesFromForm(new FormData())).toBeNull();
  });

  it("calcola totali come il database (IGIC 7 %)", () => {
    expect(invoiceTotals([{ description: "Pro", quantity: 1, unit_cents: 12000 }], 7)).toEqual({ subtotal: 12000, tax: 840, total: 12840 });
    expect(invoiceTotals([{ description: "x", quantity: 3, unit_cents: 333 }], 21)).toEqual({ subtotal: 999, tax: 210, total: 1209 });
  });

  it("formatta gli importi nella valuta", () => {
    expect(money(12840, "EUR", "it")).toContain("128,40");
    expect(money(12000, "CHF", "de")).toContain("120");
  });

  it("la panoramica vuota non rompe la pagina", () => {
    const o = parseOverview(null);
    expect(o.economy).toEqual([]);
    expect(o.owners.organizations).toBe(0);
    expect(o.usage.weeks).toEqual([]);
  });
});
