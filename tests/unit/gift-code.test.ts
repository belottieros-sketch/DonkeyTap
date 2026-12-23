import { describe, expect, it } from "vitest";

import { normalizeGiftCode } from "@/lib/partners";

// T6: il link della bozza regalo arriva spesso in un messaggio che finisce con un punto.
describe("codice regalo ripulito (T6)", () => {
  it("toglie il punto finale e la punteggiatura ai bordi", () => {
    expect(normalizeGiftCode("K9C5-QLPJ-9VXH.")).toBe("K9C5-QLPJ-9VXH");
    expect(normalizeGiftCode("«K9C5-QLPJ-9VXH»,")).toBe("K9C5-QLPJ-9VXH");
    expect(normalizeGiftCode("%22K9C5-QLPJ-9VXH%22!")).toBe("K9C5-QLPJ-9VXH");
    expect(normalizeGiftCode("  K9C5-QLPJ-9VXH?) ")).toBe("K9C5-QLPJ-9VXH");
  });

  it("accetta il codice scritto in minuscolo", () => {
    expect(normalizeGiftCode("k9c5-qlpj-9vxh")).toBe("K9C5-QLPJ-9VXH");
  });

  it("un codice già pulito resta uguale", () => {
    expect(normalizeGiftCode("K9C5-QLPJ-9VXH")).toBe("K9C5-QLPJ-9VXH");
  });
});
