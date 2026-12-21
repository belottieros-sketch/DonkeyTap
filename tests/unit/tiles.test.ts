import { describe, expect, it } from "vitest";

import { parsePublicScreen, toPublicTile } from "@/lib/public-screen";
import { contactHref, isAllowedHref, isAllowedHttpsUrl, tileConfigSchemas } from "@/lib/tiles/links";

// CLAUDE.md: link ammessi solo https, tel, mailto e i protocolli equivalenti
// per WhatsApp e mappe.
describe("link e configurazione delle icone", () => {
  it("ammette solo https", () => {
    expect(isAllowedHttpsUrl("https://example.com/menu?x=1")).toBe(true);
    for (const bad of [
      "http://example.com",
      "javascript:alert(1)",
      "data:text/html,hi",
      "https://exa mple.com",
      "https://example.com/\"onmouseover=",
      "//example.com",
    ]) {
      expect(isAllowedHttpsUrl(bad)).toBe(false);
    }
  });

  it("costruisce i link dei contatti", () => {
    expect(contactHref({ kind: "phone", value: "+34600000001" })).toBe("tel:+34600000001");
    expect(contactHref({ kind: "whatsapp", value: "+34600000001" })).toBe("https://wa.me/34600000001");
    expect(contactHref({ kind: "email", value: "a@example.com" })).toBe("mailto:a@example.com");
    expect(contactHref({ kind: "map", value: "Calle 1, Arona" })).toBe(
      "https://www.google.com/maps/search/?api=1&query=Calle%201%2C%20Arona",
    );
  });

  it("rifiuta configurazioni non valide", () => {
    expect(tileConfigSchemas.contact.safeParse({ kind: "phone", value: "600 000 001" }).success).toBe(false);
    expect(tileConfigSchemas.contact.safeParse({ kind: "sms", value: "+34600000001" }).success).toBe(false);
    expect(tileConfigSchemas.link.safeParse({ url: "javascript:alert(1)" }).success).toBe(false);
    expect(tileConfigSchemas.file.safeParse({ url: "/esempi/../segreto.pdf" }).success).toBe(false);
    expect(tileConfigSchemas.file.safeParse({ url: "/esempi/brochure.pdf" }).success).toBe(true);
  });

  it("controllo finale sugli indirizzi", () => {
    expect(isAllowedHref("tel:+34600000001")).toBe(true);
    expect(isAllowedHref("mailto:a@example.com")).toBe(true);
    expect(isAllowedHref("/p/casa/i/abc")).toBe(true);
    expect(isAllowedHref("tel:javascript")).toBe(false);
    // Numeri brevi (Comuni): 3–6 cifre, senza zero iniziale.
    expect(isAllowedHref("tel:112")).toBe(true);
    expect(isAllowedHref("tel:116117")).toBe(true);
    expect(isAllowedHref("tel:12")).toBe(false);
    expect(isAllowedHref("tel:0112")).toBe(false);
    expect(tileConfigSchemas.contact.safeParse({ kind: "phone", value: "112" }).success).toBe(true);
    expect(tileConfigSchemas.contact.safeParse({ kind: "whatsapp", value: "112" }).success).toBe(false);
    expect(isAllowedHref("vbscript:x")).toBe(false);
  });

  it("scarta le icone con tipo o configurazione non ammessi", () => {
    const base = { id: "00000000-0000-4000-8000-000000000001", label: { es: "x" }, icon: "globe", color: null, in_action_bar: false };
    expect(toPublicTile({ ...base, type: "wifi", config: { ssid: "x" } })).toBeNull();
    expect(toPublicTile({ ...base, type: "link", config: { url: "http://x.com" } })).toBeNull();
    expect(toPublicTile({ ...base, type: "link", config: { url: "https://x.com" } })?.action).toEqual({
      kind: "external",
      href: "https://x.com",
    });
  });

  it("le icone non di contatto non entrano nella barra in basso", () => {
    const tile = toPublicTile({
      id: "00000000-0000-4000-8000-000000000001",
      label: { es: "Web" },
      icon: "globe",
      color: null,
      in_action_bar: true,
      type: "link",
      config: { url: "https://x.com" },
    });
    expect(tile?.inActionBar).toBe(false);
  });

  it("una risposta inattesa del database diventa 'non trovato'", () => {
    expect(parsePublicScreen({ status: "ok" })).toEqual({ status: "not_found" });
    expect(parsePublicScreen(null)).toEqual({ status: "not_found" });
    expect(parsePublicScreen({ status: "moved", slug: "nuovo" })).toEqual({ status: "moved", slug: "nuovo" });
  });
});

// T1.5: un marchio senza file ufficiale (icon null) resta valido e usa l'icona nostra.
describe("servizi senza logo ufficiale", () => {
  it("icon null è accettato", () => {
    const tile = toPublicTile({
      id: "00000000-0000-4000-8000-000000000001",
      type: "link",
      label: { es: "Amazon" },
      icon: "shopping-bag",
      color: null,
      config: { url: "https://example.com/tienda" },
      in_action_bar: false,
      service: { key: "amazon", name: "Amazon", icon: null, icon_dark: null, background: "#ffffff", night: "glass", scale: 0.6 },
    });
    expect(tile?.service?.icon).toBeNull();
    expect(tile?.icon).toBe("shopping-bag");
  });
});

// C4: Wi-Fi vero; schede con pulsanti (Prenota, Come arrivare, guida della casa).
describe("Wi-Fi e pulsanti delle schede", () => {
  const base = { id: "00000000-0000-4000-8000-000000000001", label: { es: "x" }, icon: "wifi", color: null, in_action_bar: true };

  it("il Wi-Fi diventa una scheda con rete e password, mai nella barra", () => {
    const tile = toPublicTile({ ...base, type: "wifi", config: { ssid: "Casa_5G", password: "segreta-123", security: "WPA" } });
    expect(tile?.inActionBar).toBe(false);
    expect(tile?.action).toEqual({ kind: "wifi", ssid: "Casa_5G", password: "segreta-123", security: "WPA", locked: false });
    expect(toPublicTile({ ...base, type: "wifi", config: { ssid: "Casa", password: "corta", security: "WPA" } })).toBeNull();
    expect(toPublicTile({ ...base, type: "wifi", config: { ssid: "Casa", security: "nopass" } })?.action).toMatchObject({ password: "" });
    expect(tileConfigSchemas.wifi.safeParse({ ssid: "a\nb", password: "segreta-123", security: "WPA" }).success).toBe(false);
  });

  it("C4: con il PIN la password non arriva e il Wi-Fi resta da sbloccare", () => {
    const tile = toPublicTile({ ...base, type: "wifi", config: { ssid: "Casa_5G", security: "WPA" } });
    expect(tile?.action).toEqual({ kind: "wifi", ssid: "Casa_5G", password: "", security: "WPA", locked: true });
    expect(toPublicTile({ ...base, type: "wifi", config: { ssid: "Casa", security: "nopass" } })?.action).toMatchObject({ locked: false });
  });

  it("pulsanti solo https, tel, mailto o /p/{slug}; al massimo 12", () => {
    const panel = (buttons: unknown) => toPublicTile({ ...base, icon: "bed", type: "panel", config: { body: { es: "Casa" }, buttons } });
    const ok = { label: { es: "Reservar" }, href: "https://example.com/r" };
    expect(panel([ok, { label: { es: "Guía" }, href: "/p/casa-del-sol" }])?.action).toMatchObject({
      kind: "panel",
      buttons: [ok, { label: { es: "Guía" }, href: "/p/casa-del-sol" }],
    });
    expect(panel(Array(12).fill(ok))?.action).toMatchObject({ kind: "panel" });
    expect(panel(Array(13).fill(ok))).toBeNull();
    for (const href of ["javascript:alert(1)", "http://x.com", "/p/../admin", "/admin", "tel:12"]) {
      expect(panel([{ label: { es: "X" }, href }])).toBeNull();
    }
    expect(panel(undefined)?.action).toMatchObject({ kind: "panel", buttons: [] });
  });
});

// G1: dalla vetrina, l'icona di una casa apre la sua pagina DonkeyTap.
describe("link a una schermata DonkeyTap", () => {
  const base = { id: "00000000-0000-4000-8000-000000000001", label: { es: "Casa" }, icon: "bed", color: null, in_action_bar: false };
  it("ammette solo /p/{slug}", () => {
    expect(toPublicTile({ ...base, type: "link", config: { url: "/p/borza-casa-del-sol" } })?.action).toEqual({
      kind: "external",
      href: "/p/borza-casa-del-sol",
    });
    for (const url of ["/p/../admin", "/admin", "/p/Casa", "//evil.com", "/p/a/b"]) {
      expect(toPublicTile({ ...base, type: "link", config: { url } })).toBeNull();
    }
  });
});
