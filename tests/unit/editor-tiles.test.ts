import { describe, expect, it } from "vitest";

import {
  kindOf,
  mergeLocalized,
  mergeTileConfig,
  normalizePhone,
  reorder,
  serviceUrl,
  slugify,
  isValidSlug,
  tileFromForm,
  type ServiceOption,
} from "@/lib/editor/tiles";

const services: ServiceOption[] = [
  { key: "instagram", name: "Instagram", urlTemplate: "https://www.instagram.com/{value}" },
  { key: "website", name: "Sito", urlTemplate: null },
];

function form(values: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
}

describe("T2 editor: icone dal modulo", () => {
  it("rifiuta un'etichetta vuota o troppo lunga", () => {
    expect(tileFromForm("link", form({ label: "", url: "https://a.es" }), "es", services)).toEqual({ ok: false, error: "errLabel" });
    expect(tileFromForm("link", form({ label: "x".repeat(41), url: "https://a.es" }), "es", services)).toMatchObject({ ok: false });
  });

  it("link: solo https (CLAUDE.md, link ammessi)", () => {
    expect(tileFromForm("link", form({ label: "Web", url: "http://a.es" }), "es", services)).toEqual({ ok: false, error: "errUrl" });
    expect(tileFromForm("link", form({ label: "Web", url: "javascript:alert(1)" }), "es", services)).toEqual({ ok: false, error: "errUrl" });
    const ok = tileFromForm("link", form({ label: "Web", url: "https://a.es/menu" }), "es", services);
    expect(ok).toMatchObject({ ok: true, tile: { type: "link", service: null, config: { url: "https://a.es/menu" } } });
  });

  it("servizio: nome utente o indirizzo intero", () => {
    const fromHandle = tileFromForm("service", form({ label: "IG", service: "instagram", value: "@borza" }), "es", services);
    expect(fromHandle).toMatchObject({ ok: true, tile: { service: "instagram", config: { url: "https://www.instagram.com/borza" } } });
    expect(tileFromForm("service", form({ label: "IG", service: "nessuno", value: "x" }), "es", services)).toEqual({ ok: false, error: "errService" });
    expect(tileFromForm("service", form({ label: "S", service: "website", value: "solonome" }), "es", services)).toEqual({ ok: false, error: "errService" });
  });

  it("telefono e WhatsApp: numero normalizzato, barra solo se richiesta", () => {
    const t = tileFromForm("whatsapp", form({ label: "WA", value: "0034 600 11 22 33", in_action_bar: "on" }), "es", services);
    expect(t).toMatchObject({ ok: true, tile: { type: "contact", service: "whatsapp", inActionBar: true, config: { kind: "whatsapp", value: "+34600112233" } } });
    expect(tileFromForm("phone", form({ label: "Tel", value: "ciao" }), "es", services)).toEqual({ ok: false, error: "errPhone" });
  });

  it("email e mappa", () => {
    expect(tileFromForm("email", form({ label: "Mail", value: "Info@Casa.ES" }), "es", services)).toMatchObject({ ok: true, tile: { config: { value: "info@casa.es" } } });
    expect(tileFromForm("email", form({ label: "Mail", value: "nope" }), "es", services)).toEqual({ ok: false, error: "errEmail" });
    expect(tileFromForm("map", form({ label: "Mappa", value: "" }), "es", services)).toEqual({ ok: false, error: "errAddress" });
    expect(tileFromForm("map", form({ label: "Mappa", value: "Calle 1", url: "http://x" }), "es", services)).toEqual({ ok: false, error: "errUrl" });
  });

  it("scheda: testo nella lingua del profilo, pulsanti controllati", () => {
    const t = tileFromForm("panel", form({ label: "Info", body: "Ciao\r\nmondo", button_label_1: "Sito", button_href_1: "https://a.es" }), "it", services);
    expect(t).toMatchObject({ ok: true, tile: { type: "panel", config: { body: { it: "Ciao\nmondo" }, buttons: [{ label: { it: "Sito" }, href: "https://a.es" }] } } });
    expect(tileFromForm("panel", form({ label: "Info", body: "x", button_label_1: "Bad", button_href_1: "ftp://a" }), "it", services)).toEqual({ ok: false, error: "errButton" });
  });

  it("Wi-Fi (C4): rete aperta senza password", () => {
    const t = tileFromForm("wifi", form({ label: "Wi-Fi", ssid: "Casa", password: "segreta", security: "nopass" }), "es", services);
    expect(t).toMatchObject({ ok: true, tile: { type: "wifi", config: { ssid: "Casa", password: "", security: "nopass" } } });
    expect(tileFromForm("wifi", form({ label: "Wi-Fi", ssid: "", security: "WPA" }), "es", services)).toEqual({ ok: false, error: "errWifi" });
  });

  it("disegno non valido: torna quello del tipo", () => {
    const t = tileFromForm("phone", form({ label: "Tel", value: "+34600112233", icon: "<script>" }), "es", services);
    expect(t).toMatchObject({ ok: true, tile: { icon: "phone" } });
  });
});

describe("T2 editor: utilità", () => {
  it("kindOf riconosce il tipo salvato", () => {
    expect(kindOf({ type: "link", service: "instagram", config: {} })).toBe("service");
    expect(kindOf({ type: "contact", service: null, config: { kind: "email" } })).toBe("email");
    expect(kindOf({ type: "file", service: null, config: {} })).toBeNull();
  });

  it("normalizePhone e serviceUrl", () => {
    expect(normalizePhone("(+34) 600-11.22/33")).toBe("+34600112233");
    expect(serviceUrl(services[0], "https://www.instagram.com/x")).toBe("https://www.instagram.com/x");
    expect(serviceUrl(services[0], "nome con spazi")).toBeNull();
  });

  it("mergeLocalized e mergeTileConfig tengono le altre lingue", () => {
    expect(mergeLocalized({ es: "Hola", en: "Hi" }, "es", "Buenas")).toEqual({ es: "Buenas", en: "Hi" });
    expect(mergeLocalized({ es: "Hola", en: "Hi" }, "en", "")).toEqual({ es: "Hola" });
    const draft = { type: "panel" as const, service: null, icon: "x", label: "x", inActionBar: false, config: { body: { es: "Nuevo" } } };
    expect(mergeTileConfig(draft, { body: { es: "Viejo", ru: "Старый" } }, "es")).toEqual({ body: { es: "Nuevo", ru: "Старый" } });
  });

  it("reorder sposta di un posto e si ferma ai bordi", () => {
    const items = [{ id: "a" }, { id: "b" }, { id: "c" }];
    expect(reorder(items, "b", "up").map((i) => i.id)).toEqual(["b", "a", "c"]);
    expect(reorder(items, "c", "down")).toBe(items);
  });

  it("slugify e isValidSlug", () => {
    expect(slugify("Casa del Sol — Adeje!")).toBe("casa-del-sol-adeje");
    expect(slugify("Ñu")).toBe("");
    expect(isValidSlug("casa-del-sol")).toBe(true);
    expect(isValidSlug("casa--sol")).toBe(false);
    expect(isValidSlug("-casa")).toBe(false);
  });
});
