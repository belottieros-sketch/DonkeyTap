import { describe, expect, it } from "vitest";

import { chartGeometry, niceMax, parseStats, pickPeriod, totalTaps } from "@/lib/stats";

// T6 (R5): lettura delle statistiche e grafico.
describe("statistiche (R5)", () => {
  it("periodo: solo 7, 30 o 90 giorni", () => {
    expect(pickPeriod("7")).toBe(7);
    expect(pickPeriod(["90"])).toBe(90);
    expect(pickPeriod("365")).toBe(30);
    expect(pickPeriod(undefined)).toBe(30);
  });

  it("legge il risultato del database con valori mancanti a zero", () => {
    const stats = parseStats({ days: 7, totals: { scan: 4, call: "2", share: 1 }, series: [{ day: "2026-12-22", scan: 4, taps: 3 }] });
    expect(stats.totals.scan).toBe(4);
    expect(stats.totals.call).toBe(2);
    expect(stats.totals.whatsapp).toBe(0);
    expect(totalTaps(stats)).toBe(3);
    expect(stats.pages).toEqual([]);
  });

  it("massimo tondo dell'asse e punti dentro il riquadro", () => {
    expect([0, 1, 3, 7, 12, 99, 101].map(niceMax)).toEqual([1, 1, 5, 10, 20, 100, 200]);
    const g = chartGeometry(
      [
        { day: "a", scan: 0, taps: 10 },
        { day: "b", scan: 5, taps: 0 },
      ],
      300,
      100,
    );
    expect(g.max).toBe(10);
    expect(g.taps).toBe("0,0 300,100");
    expect(g.scan).toBe("0,100 300,50");
  });
});
