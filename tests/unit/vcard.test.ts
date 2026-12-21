import { describe, expect, it } from "vitest";

import { parsePublicScreen } from "@/lib/public-screen";
import { buildVcard, escapeVcard, vcardFileName } from "@/lib/vcard";

// T5 (anticipo): "Salva nel telefono" senza account. Il file contatto non
// contiene mai codici Wi-Fi o d'accesso né i testi delle schede.
const tile = (n: number, type: string, icon: string, config: unknown, inBar = false) => ({
  id: `00000000-0000-4000-8000-00000000000${n}`,
  type,
  label: { es: `T${n}` },
  icon,
  color: null,
  config,
  in_action_bar: inBar,
  service: null,
});

const screen = parsePublicScreen({
  status: "ok",
  branding: false,
  profile: {
    slug: "casa-del-sol",
    type: "rental",
    category: "apartment",
    name: { es: "Casa del Sol; Adeje", it: "Casa del Sol" },
    tagline: { es: "Costa Adeje, 4 huéspedes" },
    logo: null,
    theme: { key: "mare", accent: "#0e7490", tile_shape: "rounded" },
    background: null,
    default_language: "es",
    languages: ["es", "it"],
    opening_hours: null,
    timezone: "Atlantic/Canary",
    verified: false,
    founder: false,
    bar: { save: true, share: true },
    showcase: null,
  },
  screen: { id: "00000000-0000-4000-8000-000000000100", notice: null, noindex: true },
  tiles: [
    tile(1, "contact", "phone", { kind: "phone", value: "+34600000001" }, true),
    tile(2, "contact", "message-circle", { kind: "whatsapp", value: "+34600000002" }, true),
    tile(3, "contact", "mail", { kind: "email", value: "hola@example.com" }),
    tile(4, "link", "globe", { url: "https://example.com" }),
    tile(5, "wifi", "wifi", { ssid: "CasaDelSol_5G", password: "Sol-Adeje-2027", security: "WPA" }),
    tile(6, "panel", "key-round", { body: { es: "Código de la caja de llaves: 4321" } }),
    tile(7, "contact", "siren", { kind: "phone", value: "112" }),
    tile(8, "panel", "door-open", {
      blocks: [{ type: "code", items: [{ label: { es: "Portal" }, value: "PORTA-9876" }] }],
    }),
  ],
});

describe("file contatto (vCard)", () => {
  it("contiene nome, telefoni, email, sito e indirizzo della schermata", () => {
    if (screen.status !== "ok") throw new Error("schermata non valida");
    const card = buildVcard(screen, "it", "https://donkeytap.example/p/casa-del-sol");
    expect(card).toMatch(/^BEGIN:VCARD\r\nVERSION:3\.0\r\nFN:Casa del Sol\r\n/);
    expect(card).toContain("TEL;TYPE=VOICE:+34600000001\r\n");
    expect(card).toContain("TEL;TYPE=CELL:+34600000002\r\n");
    expect(card).not.toContain(":112\r\n"); // i numeri brevi restano fuori
    expect(card).toContain("EMAIL:hola@example.com\r\n");
    expect(card).toContain("URL:https://example.com\r\n");
    expect(card).toContain("URL:https://donkeytap.example/p/casa-del-sol\r\nEND:VCARD\r\n");
  });

  it("non contiene mai rete, password Wi-Fi o codici delle schede", () => {
    if (screen.status !== "ok") throw new Error("schermata non valida");
    const card = buildVcard(screen, "es", "https://donkeytap.example/p/casa-del-sol");
    // C4: nemmeno i blocchi "Codici d'accesso".
    for (const secret of ["CasaDelSol_5G", "Sol-Adeje-2027", "4321", "llaves", "PORTA-9876", "Portal"]) expect(card).not.toContain(secret);
    expect(card).toContain("FN:Casa del Sol\\; Adeje");
  });

  it("protegge i caratteri speciali e il nome del file", () => {
    expect(escapeVcard("a,b;c\\d\ne")).toBe("a\\,b\\;c\\\\d\\ne");
    expect(vcardFileName("casa-del-sol")).toBe("casa-del-sol.vcf");
    expect(vcardFileName("../x")).toBe("x.vcf");
  });
});
