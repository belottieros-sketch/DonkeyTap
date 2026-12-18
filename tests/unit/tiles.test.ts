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
