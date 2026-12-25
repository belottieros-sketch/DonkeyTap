import { describe, expect, it } from "vitest";

import { classifyOrigin, cleanCampaign, readOrigin } from "@/lib/site/origin";

// Fase 5 del sito: provenienza senza cookie, calcolata all'arrivo.
const at = (search: string, referrer = "") => classifyOrigin({ search, referrer, host: "donkeytap.com" });

describe("provenienza delle visite del sito", () => {
  it("riconosce motori di ricerca, social e messaggi dalla pagina di provenienza", () => {
    expect(at("", "https://www.google.es/")).toEqual({ source: "google", campaign: "" });
    expect(at("", "https://duckduckgo.com/")).toMatchObject({ source: "search" });
    expect(at("", "https://l.instagram.com/?u=x")).toMatchObject({ source: "instagram" });
    expect(at("", "https://m.facebook.com/")).toMatchObject({ source: "facebook" });
    expect(at("", "https://web.whatsapp.com/")).toMatchObject({ source: "whatsapp" });
    expect(at("", "https://www.tiktok.com/@x")).toMatchObject({ source: "tiktok" });
    expect(at("", "https://blog.example.org/post")).toMatchObject({ source: "other" });
    expect(at("", "https://donkeytap.com/it/prezzi")).toMatchObject({ source: "direct" });
    expect(at("")).toMatchObject({ source: "direct" });
  });

  it("utm e ?src= vincono sulla pagina di provenienza; la campagna si ripulisce", () => {
    expect(at("?utm_source=qr&utm_campaign=Volantino Adeje", "https://www.google.com/")).toEqual({ source: "qr", campaign: "volantino-adeje" });
    expect(at("?utm_source=IG")).toMatchObject({ source: "instagram" });
    expect(at("?utm_source=newsletter")).toMatchObject({ source: "other" });
    expect(at("?src=whatsapp&cmp=natale")).toEqual({ source: "whatsapp", campaign: "natale" });
    expect(at("?gclid=abc")).toMatchObject({ source: "google" });
    expect(at("?fbclid=abc")).toMatchObject({ source: "facebook" });
  });

  it("valori dal browser sempre validi", () => {
    expect(readOrigin("<script>", "Città Più Bella!")).toEqual({ source: "direct", campaign: "citta-piu-bella" });
    expect(cleanCampaign("x".repeat(60))).toHaveLength(40);
    expect(cleanCampaign(42)).toBe("");
  });
});
