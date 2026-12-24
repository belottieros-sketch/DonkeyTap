import { describe, expect, it } from "vitest";

import { licencesLeft, parseLicenceForm } from "@/lib/site/licence";

// Modulo della licenza gratuita (decisioni di Eros del 2026-12-24).
const good: Record<string, string> = {
  company: "Bar Esempio SL",
  address: "Calle Mayor 1, Adeje",
  country: "ES",
  vat: "B12345678",
  business: "restaurant",
  pages: "2",
  contact: "Ana Prueba",
  email: "Ana@Example.com",
  phone: "",
  message: "",
  privacy: "on",
};
const form = (over: Record<string, string> = {}) => (name: string) => ({ ...good, ...over })[name] ?? "";

describe("richiesta di licenza", () => {
  it("dati validi: email in minuscolo, telefono e messaggio vuoti diventano null", () => {
    const res = parseLicenceForm(form());
    expect(res).toEqual({
      data: expect.objectContaining({ email: "ana@example.com", pages: 2, phone: null, message: null, business: "restaurant" }),
    });
  });

  it("campi mancanti o sbagliati e consenso mancante", () => {
    const res = parseLicenceForm(form({ company: "", email: "no", pages: "0", business: "casino", privacy: "", phone: "abc" }));
    expect(res).toEqual({
      errors: { company: "required", email: "invalid", pages: "invalid", business: "invalid", privacy: "required", phone: "invalid" },
    });
  });

  it("licenze rimaste, mai sotto zero", () => {
    expect(licencesLeft({ total: 1000, given: 7 })).toBe(993);
    expect(licencesLeft({ total: 5, given: 9 })).toBe(0);
  });
});
