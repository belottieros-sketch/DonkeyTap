import { describe, expect, it } from "vitest";

import { applyDraft, NEW_TILE_ID, type LookOptions, type ServiceDisplay } from "@/lib/editor/draft";
import { parsePublicScreen } from "@/lib/screen-data";

// Anteprima dal vivo dell'editor (docs/PIANO-WEB.md): la schermata come
// diventerà, dai campi non ancora salvati. Non salva nulla.

const base = parsePublicScreen({
  status: "ok",
  branding: true,
  profile: {
    slug: "comune-prova",
    type: "municipality",
    category: null,
    name: { it: "Comune di Prova" },
    tagline: { it: "Uffici e numeri utili" },
    logo: null,
    theme: { key: "mare", accent: "#0e7490", tile_shape: "rounded" },
    background: { key: "giardino", image: "/sfondi/giardino.webp", tone: "light" },
    default_language: "it",
    languages: ["it"],
    opening_hours: null,
    timezone: "Europe/Rome",
    verified: false,
    founder: false,
    bar: { save: true, share: true },
    showcase: null,
  },
  screen: { id: "00000000-0000-4000-8000-000000000100", notice: null, noindex: true },
  tiles: [
    {
      id: "00000000-0000-4000-8000-000000000001",
      type: "contact",
      label: { it: "Centralino", en: "Switchboard" },
      icon: "phone",
      color: null,
      config: { kind: "phone", value: "+390301234567" },
      in_action_bar: true,
      service: null,
    },
  ],
});
if (base.status !== "ok") throw new Error("schermata di prova non valida");

const look: LookOptions = {
  backgrounds: [{ key: "notte", image: "/sfondi/notte.webp", tone: "dark" }],
  themes: [{ key: "bosco", accent: "#166534", tileShape: "circle" }],
};
const services: ServiceDisplay[] = [
  {
    key: "instagram",
    name: "Instagram",
    icon: "/brand/instagram.webp",
    icon_dark: null,
    background: "#ffffff",
    night: "keep",
    scale: 0.8,
    url_template: "https://www.instagram.com/{value}",
  },
];
const options = { lang: "it" as const, look, services };

function form(values: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
}

describe("anteprima dal vivo", () => {
  it("dati: nome e descrizione cambiano subito; un nome vuoto lascia quello di prima", () => {
    const { screen } = applyDraft(base, { mode: "details" }, form({ name: "Comune di Pontoglio", tagline: "" }), options);
    expect(screen.profile.name.it).toBe("Comune di Pontoglio");
    expect(screen.profile.tagline.it).toBe("");
    const empty = applyDraft(base, { mode: "details" }, form({ name: "  " }), options);
    expect(empty.screen.profile.name.it).toBe("Comune di Prova");
  });

  it("aspetto: sfondo, tema e barra", () => {
    const { screen } = applyDraft(base, { mode: "look" }, form({ background: "notte", theme: "bosco", bar_share: "on" }), options);
    expect(screen.profile.background).toEqual({ image: "/sfondi/notte.webp", tone: "dark" });
    expect(screen.profile.accent).toBe("#166534");
    expect(screen.profile.tileShape).toBe("circle");
    expect(screen.profile.bar).toEqual({ save: false, share: true });
    // Una chiave sconosciuta non cambia lo sfondo.
    const unknown = applyDraft(base, { mode: "look" }, form({ background: "boh" }), options);
    expect(unknown.screen.profile.background).toEqual(base.profile.background);
  });

  it("icona modificata: al suo posto, con le altre lingue", () => {
    const source = { mode: "tile", kind: "phone", tileId: "00000000-0000-4000-8000-000000000001" } as const;
    const { screen } = applyDraft(base, source, form({ label: "Emergenze", value: "112", icon: "siren", in_action_bar: "on" }), options);
    expect(screen.tiles).toHaveLength(1);
    expect(screen.tiles[0]).toMatchObject({
      label: { it: "Emergenze", en: "Switchboard" },
      icon: "siren",
      action: { kind: "external", href: "tel:112" },
    });
  });

  it("icona nuova: in fondo, con il logo del servizio", () => {
    const source = { mode: "tile", kind: "service", tileId: null } as const;
    const { screen } = applyDraft(base, source, form({ label: "Instagram", service: "instagram", value: "@comune" }), options);
    expect(screen.tiles).toHaveLength(2);
    expect(screen.tiles[1]).toMatchObject({
      id: NEW_TILE_ID,
      service: { key: "instagram", icon: "/brand/instagram.webp" },
      action: { kind: "external", href: "https://www.instagram.com/comune" },
    });
  });

  it("scheda: si mostra aperta; campi non validi lasciano la schermata com'è", () => {
    const source = { mode: "tile", kind: "panel", tileId: null } as const;
    const ok = applyDraft(base, source, form({ label: "Numeri utili", body: "Uffici", button_label_1: "Emergenze", button_href_1: "tel:112" }), options);
    expect(ok.panelTile?.action).toMatchObject({ kind: "panel", buttons: [{ label: { it: "Emergenze" }, href: "tel:112" }] });
    const bad = applyDraft(base, source, form({ label: "Numeri utili", body: "Uffici", button_label_1: "X", button_href_1: "javascript:alert(1)" }), options);
    expect(bad.screen).toBe(base);
    expect(bad.panelTile).toBeNull();
  });
});
