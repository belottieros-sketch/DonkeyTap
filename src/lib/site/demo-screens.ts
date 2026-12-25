import type { OkScreen } from "@/components/phone-screen/phone-screen";
import type { Block } from "@/lib/tiles/blocks";
import type { PublicTile, TileService } from "@/lib/screen-data";
import { LOCALES } from "@/lib/i18n/config";

import { tr } from "./demo-i18n";

/**
 * Esempi INVENTATI per il telefono della home (fase 2, docs/PIANO-SITO.md):
 * uno per ogni tipo di attività. Nessun locale, persona o numero reale:
 * telefoni fittizi +34 600 000 0xx, link example.com. Testi scritti in
 * italiano e tradotti in demo-i18n.ts (fase 4). Sono dati del sito, non del
 * database: la home non dipende da Supabase.
 */
export const DEMO_KEYS = ["restaurant", "rental", "town", "person", "business"] as const;
/** «hotel» compare solo nella pagina Hotel e B&B, non tra le schede della home. */
export type DemoKey = (typeof DEMO_KEYS)[number] | "hotel";

const SERVICES: Record<string, TileService> = {
  whatsapp: { key: "whatsapp", name: "WhatsApp", icon: "/brand/whatsapp.svg", iconDark: null, background: "#25d366", night: "keep", scale: 0.64 },
  instagram: {
    key: "instagram",
    name: "Instagram",
    icon: "/brand/instagram.webp",
    iconDark: null,
    background: "radial-gradient(circle at 30% 107%, #fdf497 0%, #fdf497 5%, #fd5949 45%, #d6249f 60%, #285aeb 90%)",
    night: "keep",
    scale: 1,
  },
  google_maps: { key: "google_maps", name: "Google Maps", icon: "/brand/google-maps.png", iconDark: null, background: "#ffffff", night: "glass", scale: 0.66 },
  tripadvisor: { key: "tripadvisor", name: "Tripadvisor", icon: "/brand/tripadvisor.svg", iconDark: null, background: "#34e0a1", night: "keep", scale: 0.7 },
  thefork: { key: "thefork", name: "TheFork", icon: "/brand/thefork.png", iconDark: null, background: "#ffffff", night: "glass", scale: 0.66 },
  booking: { key: "booking", name: "Booking.com", icon: "/brand/booking.svg", iconDark: null, background: "#003a9a", night: "keep", scale: 0.6 },
  facebook: { key: "facebook", name: "Facebook", icon: "/brand/facebook.svg", iconDark: null, background: "#ffffff", night: "glass", scale: 0.72 },
  linkedin: { key: "linkedin", name: "LinkedIn", icon: "/brand/linkedin.png", iconDark: null, background: "#0a66c2", night: "keep", scale: 0.58 },
  calendly: { key: "calendly", name: "Calendly", icon: "/brand/calendly.svg", iconDark: null, background: "#006bff", night: "keep", scale: 0.6 },
  youtube: { key: "youtube", name: "YouTube", icon: "/brand/youtube.svg", iconDark: null, background: "#ffffff", night: "glass", scale: 0.66 },
};

let seq = 0;
const id = (key: string) => `00000000-0000-4000-9000-${String(++seq).padStart(6, "0")}${key.slice(0, 6).padEnd(6, "0").replace(/[^0-9a-f]/g, "0")}`;

type TileInput = { label: string; icon: string; color?: string; bar?: boolean; service?: string };

function tile(key: string, t: TileInput, rest: Pick<PublicTile, "type" | "contactKind" | "action">): PublicTile {
  return {
    id: id(key),
    label: tr(t.label),
    icon: t.icon,
    color: t.color ?? null,
    inActionBar: t.bar ?? false,
    service: t.service ? SERVICES[t.service] : null,
    parentId: null,
    highlight: null,
    warning: null,
    coded: false,
    schedule: null,
    ...rest,
  };
}

const call = (key: string, label: string, n: string, bar = true) =>
  tile(key, { label, icon: "phone", bar }, { type: "contact", contactKind: "phone", action: { kind: "external", href: `tel:+3460000${n}` } });
const whatsapp = (key: string, n: string, bar = true) =>
  tile(key, { label: "WhatsApp", icon: "message-circle", bar, service: "whatsapp" }, { type: "contact", contactKind: "whatsapp", action: { kind: "external", href: `https://wa.me/3460000${n}` } });
const map = (key: string, label = "Come arrivare") =>
  tile(key, { label, icon: "map-pin", service: "google_maps" }, { type: "contact", contactKind: "map", action: { kind: "external", href: "https://www.google.com/maps/search/?api=1&query=Tenerife" } });
const link = (key: string, t: TileInput, path: string) =>
  tile(key, t, { type: "link", contactKind: null, action: { kind: "external", href: `https://example.com/${path}` } });
const panel = (key: string, t: TileInput, blocks: Block[], buttons: { label: string; href: string }[] = []) =>
  tile(key, t, {
    type: "panel",
    contactKind: null,
    action: { kind: "panel", body: {}, blocks, buttons: buttons.map((b) => ({ label: tr(b.label), href: b.href })) },
  });

/** Icone in più (link finti) per riempire la prima pagina come una pagina vera. */
const more = (key: string, items: [string, string, string?][]) =>
  items.map(([label, icon, color], i) => link(`${key}${i}`, { label, icon, color }, `${key}-${i}`));

const week = (from: string, to: string, days: string[]) => Object.fromEntries(days.map((d) => [d, [[from, to]]]));
const WORKDAYS = ["mon", "tue", "wed", "thu", "fri"];

function profile(key: DemoKey, p: { name: string; tagline: string; accent: string; background: string; tone: "light" | "dark"; type: string }): OkScreen["profile"] {
  return {
    slug: `esempio-${key}`,
    type: p.type,
    name: tr(p.name),
    tagline: tr(p.tagline),
    logo: null,
    accent: p.accent,
    tileShape: "rounded",
    background: { image: `/sfondi/${p.background}.webp`, tone: p.tone },
    defaultLanguage: "it",
    languages: [...LOCALES],
    openingHours: null,
    timezone: "Atlantic/Canary",
    verified: false,
    bar: { save: true, share: true },
    showcase: null,
    contentWarning: null,
  };
}

function screen(key: DemoKey, p: Parameters<typeof profile>[1], notice: string | null, tiles: PublicTile[]): OkScreen {
  return {
    status: "ok",
    branding: true,
    profile: profile(key, p),
    screen: { id: id(`s${key}`), notice: notice ? tr(notice) : null, noindex: true, pin: false, locked: false },
    tiles,
  };
}

const restaurant = screen(
  "restaurant",
  { name: "Trattoria Esempio", tagline: "Cucina di mare, pasta fresca ogni giorno", accent: "#c2410c", background: "bistrot-giardino", tone: "dark", type: "restaurant" },
  "Oggi: risotto ai frutti di mare",
  [
    panel("menu", { label: "Menù", icon: "utensils" }, [
      { type: "list", title: tr("Antipasti"), items: [tr("Burrata con pomodori · 12 €"), tr("Carpaccio di polpo · 14 €")] },
      { type: "list", title: tr("Primi"), items: [tr("Linguine alle vongole · 18 €"), tr("Tagliatelle al ragù · 15 €")] },
      { type: "notice", title: tr("Allergeni"), body: tr("Chiedi al personale: ogni piatto ha i suoi allergeni nel menù completo."), tone: "info" },
    ]),
    call("book", "Prenota", "0101"),
    whatsapp("wa", "0101"),
    panel("hours", { label: "Orari", icon: "clock", color: "#0e7490" }, [
      { type: "hours", title: tr("Cucina"), periods: [{ days: { ...week("12:30", "15:30", ["tue", "wed", "thu", "fri", "sat", "sun"]) } }] },
    ]),
    map("map"),
    link("ig", { label: "Instagram", icon: "camera", service: "instagram" }, "instagram"),
    link("ta", { label: "Recensioni", icon: "star", service: "tripadvisor" }, "recensioni"),
    link("tf", { label: "TheFork", icon: "calendar-check", service: "thefork" }, "thefork"),
    link("take", { label: "Asporto", icon: "shopping-bag", color: "#b45309" }, "asporto"),
    panel("wifi-r", { label: "Wi-Fi", icon: "wifi" }, [
      { type: "text", title: tr("Wi-Fi dei clienti"), body: tr("Rete: Trattoria-Ospiti. La password è sul tavolo.") },
    ]),
    ...more("r", [
      ["Vini", "utensils", "#9f1239"],
      ["Eventi", "calendar-check", "#db2777"],
      ["Galleria", "images", "#7c3aed"],
      ["Buono regalo", "star", "#ea580c"],
      ["Chi siamo", "globe", "#0e7490"],
      ["Catering", "shopping-bag", "#b45309"],
      ["Gruppi", "contact", "#334155"],
      ["Terrazza", "sun", "#ca8a04"],
      ["Allergeni", "file-text", "#16a34a"],
      ["Lavora con noi", "briefcase", "#475569"],
    ]),
    link("fb", { label: "Facebook", icon: "camera", service: "facebook" }, "facebook"),
    link("yt", { label: "YouTube", icon: "camera", service: "youtube" }, "youtube"),
    link("tt", { label: "Newsletter", icon: "mail", color: "#4338ca" }, "newsletter"),
    link("pay", { label: "Mancia", icon: "link", color: "#0f766e" }, "mancia"),
  ],
);

const rental = screen(
  "rental",
  { name: "Casa Esempio", tagline: "Appartamento vista mare a Los Cristianos", accent: "#0e7490", background: "mare-scogli", tone: "dark", type: "rental" },
  "Check-out entro le 11:00",
  [
    tile("wifi", { label: "Wi-Fi", icon: "wifi" }, { type: "wifi", contactKind: null, action: { kind: "wifi", ssid: "CasaEsempio", password: "mare2027", security: "WPA", locked: false } }),
    panel("arrive", { label: "Arrivo", icon: "key-round", color: "#7c3aed" }, [
      { type: "text", title: tr("Check-in"), body: tr("Dalle 15:00. La cassetta delle chiavi è a destra della porta: il codice arriva il giorno prima.") },
      { type: "list", title: tr("Parcheggio"), items: [tr("Posto auto n. 12"), tr("Ingresso da Calle Ejemplo")] },
    ]),
    panel("rules", { label: "Regole", icon: "scroll-text", color: "#334155" }, [
      { type: "list", title: tr("Regole della casa"), items: [tr("Silenzio dalle 23:00"), tr("Niente feste"), tr("Animali su richiesta")] },
    ]),
    panel("trash", { label: "Rifiuti", icon: "recycle", color: "#16a34a" }, [
      { type: "weekly", title: tr("Raccolta"), items: [{ day: "mon", label: tr("Plastica"), color: "yellow" }, { day: "wed", label: tr("Carta"), color: "blue" }, { day: "fri", label: tr("Organico"), color: "brown" }] },
    ]),
    panel("tips", { label: "Dintorni", icon: "compass", color: "#ea580c" }, [
      { type: "list", title: tr("I nostri consigli"), items: [tr("Spiaggia a 5 minuti a piedi"), tr("Supermercato aperto fino alle 22"), tr("Gita in barca dal porto")] },
    ]),
    call("host", "Chiama", "0102"),
    whatsapp("wa", "0102"),
    map("map", "Dove siamo"),
    link("bk", { label: "Prenota", icon: "calendar-check", service: "booking" }, "prenota"),
    panel("sos", { label: "Emergenze", icon: "siren", color: "#dc2626" }, [
      { type: "contacts", title: tr("Numeri utili"), items: [{ label: tr("Emergenze"), kind: "phone", value: "112" }, { label: tr("Farmacia di turno"), kind: "phone", value: "+34600000199" }] },
    ]),
    ...more("h", [
      ["Check-out", "log-out", "#7c3aed"],
      ["Lavatrice", "washing-machine", "#0891b2"],
      ["Spiagge", "sun", "#ca8a04"],
      ["Ristoranti", "utensils", "#c2410c"],
      ["Escursioni", "compass", "#16a34a"],
      ["Trasporti", "map-pin", "#1d4ed8"],
      ["Spesa", "shopping-bag", "#b45309"],
      ["Foto", "images", "#be185d"],
      ["Recensione", "star", "#4338ca"],
      ["Guida PDF", "file-text", "#334155"],
    ]),
    link("ig", { label: "Instagram", icon: "camera", service: "instagram" }, "instagram"),
    link("ab", { label: "Messaggio", icon: "message-square", color: "#0e7490" }, "messaggio"),
  ],
);

const town = screen(
  "town",
  { name: "Comune di Esempio", tagline: "Uffici, orari e numeri utili", accent: "#1d4ed8", background: "citta-viale", tone: "dark", type: "municipality" },
  "Martedì: acqua sospesa in centro dalle 9 alle 12",
  [
    panel("offices", { label: "Uffici", icon: "landmark", color: "#1d4ed8" }, [
      { type: "contacts", title: tr("Municipio"), items: [{ label: tr("Centralino"), kind: "phone", value: "+34600000103" }, { label: tr("Email"), kind: "email", value: "info@example.com" }] },
      { type: "hours", title: tr("Anagrafe"), periods: [{ days: week("08:00", "14:00", WORKDAYS) }] },
    ]),
    panel("trash", { label: "Rifiuti", icon: "recycle", color: "#16a34a" }, [
      { type: "weekly", title: tr("Calendario"), items: [{ day: "mon", label: tr("Organico"), color: "brown" }, { day: "thu", label: tr("Plastica"), color: "yellow" }, { day: "sat", label: tr("Vetro"), color: "green" }] },
    ]),
    panel("events", { label: "Eventi", icon: "calendar-check", color: "#db2777" }, [
      { type: "list", title: tr("Questo mese"), items: [tr("Sabato: mercato in piazza"), tr("Domenica: concerto al teatro")] },
    ]),
    panel("pharmacy", { label: "Farmacie", icon: "pharmacy" }, [
      { type: "contacts", title: tr("Di turno oggi"), items: [{ label: tr("Farmacia Centrale"), kind: "phone", value: "+34600000113" }] },
    ]),
    panel("sos", { label: "Emergenze", icon: "siren", color: "#dc2626" }, [
      { type: "contacts", title: tr("Numeri utili"), items: [{ label: tr("Emergenze"), kind: "phone", value: "112" }, { label: tr("Polizia locale"), kind: "phone", value: "+34600000123" }] },
    ]),
    call("call", "Chiama", "0103"),
    map("map", "Municipio"),
    link("web", { label: "Sito web", icon: "globe" }, "comune"),
    link("fb", { label: "Facebook", icon: "camera", service: "facebook" }, "facebook"),
    panel("news", { label: "Avvisi", icon: "megaphone", color: "#ea580c" }, [
      { type: "notice", title: tr("Lavori in corso"), body: tr("Via Esempio chiusa al traffico fino a venerdì."), tone: "warning" },
    ]),
    ...more("c", [
      ["Turismo", "compass", "#0891b2"],
      ["Spiagge", "sun", "#ca8a04"],
      ["Trasporti", "map-pin", "#1d4ed8"],
      ["Scuole", "file-text", "#7c3aed"],
      ["Biblioteca", "scroll-text", "#9f1239"],
      ["Sport", "star", "#16a34a"],
      ["Mercati", "shopping-bag", "#b45309"],
      ["Segnala un guasto", "megaphone", "#dc2626"],
      ["Moduli", "file-text", "#334155"],
      ["Foto", "images", "#be185d"],
    ]),
    link("ig", { label: "Instagram", icon: "camera", service: "instagram" }, "instagram"),
    link("yt", { label: "YouTube", icon: "camera", service: "youtube" }, "youtube"),
    link("wa2", { label: "Canale WhatsApp", icon: "message-circle", color: "#15803d" }, "canale"),
  ],
);

const person = screen(
  "person",
  { name: "Laura Esempio", tagline: "Fotografa di matrimoni ed eventi", accent: "#be185d", background: "spiaggia-tramonto", tone: "dark", type: "person" },
  null,
  [
    call("call", "Chiama", "0104"),
    whatsapp("wa", "0104"),
    tile("mail", { label: "Email", icon: "mail", color: "#4338ca" }, { type: "contact", contactKind: "email", action: { kind: "external", href: "mailto:laura@example.com" } }),
    link("ig", { label: "Instagram", icon: "camera", service: "instagram" }, "laura"),
    panel("services", { label: "Servizi", icon: "images", color: "#be185d" }, [
      { type: "list", title: tr("Cosa faccio"), items: [tr("Matrimoni"), tr("Ritratti"), tr("Eventi aziendali")] },
    ]),
    link("portfolio", { label: "Portfolio", icon: "images", color: "#7c3aed" }, "portfolio"),
    link("cal", { label: "Appuntamento", icon: "calendar-check", service: "calendly" }, "appuntamento"),
    link("yt", { label: "YouTube", icon: "camera", service: "youtube" }, "video"),
    ...more("p", [
      ["Prezzi", "file-text", "#334155"],
      ["Matrimoni", "images", "#db2777"],
      ["Ritratti", "contact", "#7c3aed"],
      ["Eventi", "calendar-check", "#0e7490"],
      ["Recensioni", "star", "#ca8a04"],
      ["Blog", "scroll-text", "#475569"],
      ["Dove lavoro", "map-pin", "#1d4ed8"],
      ["Regala un servizio", "star", "#ea580c"],
    ]),
    link("fb", { label: "Facebook", icon: "camera", service: "facebook" }, "facebook"),
    link("li", { label: "LinkedIn", icon: "briefcase", service: "linkedin" }, "linkedin"),
  ],
);

const business = screen(
  "business",
  { name: "Solar Esempio", tagline: "Pannelli solari per case e aziende", accent: "#15803d", background: "montagne-alba", tone: "dark", type: "business" },
  "Sopralluogo gratuito fino a fine mese",
  [
    call("call", "Chiama", "0105"),
    whatsapp("wa", "0105"),
    panel("quote", { label: "Preventivo", icon: "file-text", color: "#15803d" }, [
      { type: "text", title: tr("Chiedi un preventivo"), body: tr("Scrivici la zona e la superficie del tetto: ti rispondiamo entro un giorno lavorativo.") },
    ], [{ label: "Scrivi su WhatsApp", href: "https://wa.me/34600000105" }]),
    panel("hours", { label: "Orari", icon: "clock", color: "#0e7490" }, [
      { type: "hours", title: tr("Ufficio"), periods: [{ days: week("09:00", "18:00", WORKDAYS) }] },
    ]),
    map("map", "Dove siamo"),
    link("web", { label: "Sito web", icon: "globe" }, "solar"),
    link("li", { label: "LinkedIn", icon: "briefcase", service: "linkedin" }, "linkedin"),
    link("rev", { label: "Recensioni", icon: "star", color: "#4338ca" }, "recensioni"),
    panel("jobs", { label: "Lavora con noi", icon: "briefcase", color: "#334155" }, [
      { type: "list", title: tr("Cerchiamo"), items: [tr("Installatore con patente"), tr("Tecnico commerciale")] },
    ]),
    ...more("b", [
      ["Prodotti", "sun", "#ca8a04"],
      ["Incentivi", "file-text", "#16a34a"],
      ["Lavori fatti", "images", "#7c3aed"],
      ["Assistenza", "phone-call", "#dc2626"],
      ["Garanzia", "scroll-text", "#334155"],
      ["Chi siamo", "globe", "#0e7490"],
      ["Catalogo PDF", "file-text", "#475569"],
      ["Newsletter", "mail", "#4338ca"],
    ]),
    link("ig", { label: "Instagram", icon: "camera", service: "instagram" }, "instagram"),
    link("fb", { label: "Facebook", icon: "camera", service: "facebook" }, "facebook"),
    link("yt", { label: "YouTube", icon: "camera", service: "youtube" }, "video"),
  ],
);

const hotel = screen(
  "hotel",
  { name: "Hotel Esempio", tagline: "Hotel sul mare con piscina a Costa Adeje", accent: "#0369a1", background: "mare-onde", tone: "dark", type: "rental" },
  "Stasera: cena a buffet canario dalle 19:30",
  [
    tile("wifi", { label: "Wi-Fi", icon: "wifi" }, { type: "wifi", contactKind: null, action: { kind: "wifi", ssid: "HotelEsempio", password: "ospiti2027", security: "WPA", locked: false } }),
    panel("desk", { label: "Reception", icon: "contact", color: "#0369a1" }, [
      { type: "contacts", title: tr("Aperta 24 ore su 24"), items: [{ label: tr("Reception"), kind: "phone", value: "+34600000106" }] },
    ]),
    panel("breakfast", { label: "Colazione", icon: "utensils", color: "#c2410c" }, [
      { type: "hours", title: tr("Sala colazioni"), periods: [{ days: week("07:00", "10:30", ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]) }] },
    ]),
    panel("pool", { label: "Piscina", icon: "sun", color: "#0891b2" }, [
      { type: "text", title: tr("Piscina"), body: tr("Teli in reception, lettini fino alle 19:00.") },
    ]),
    panel("trips", { label: "Escursioni", icon: "compass", color: "#16a34a" }, [
      { type: "list", title: tr("Le nostre gite"), items: [tr("Avvistamento delfini · ogni mattina"), tr("Teide al tramonto · giovedì")] },
    ]),
    panel("checkout", { label: "Check-out", icon: "log-out", color: "#7c3aed" }, [
      { type: "text", title: tr("Check-out"), body: tr("Check-out entro le 12:00. Late check-out su richiesta.") },
    ]),
    call("call", "Chiama", "0106"),
    whatsapp("wa", "0106"),
    map("map", "Dove siamo"),
    link("bk", { label: "Prenota", icon: "calendar-check", service: "booking" }, "prenota"),
    link("ta", { label: "Recensioni", icon: "star", service: "tripadvisor" }, "recensioni"),
    panel("sos", { label: "Emergenze", icon: "siren", color: "#dc2626" }, [
      { type: "contacts", title: tr("Numeri utili"), items: [{ label: tr("Emergenze"), kind: "phone", value: "112" }, { label: tr("Reception"), kind: "phone", value: "+34600000106" }] },
    ]),
    ...more("o", [
      ["Servizio in camera", "bed", "#9f1239"],
      ["Spa", "star", "#db2777"],
      ["Palestra", "briefcase", "#334155"],
      ["Bar", "utensils", "#b45309"],
      ["Ristoranti", "utensils", "#c2410c"],
      ["Navetta", "map-pin", "#1d4ed8"],
      ["Bambini", "sun", "#ca8a04"],
      ["Animazione", "calendar-check", "#7c3aed"],
      ["Lavanderia", "washing-machine", "#0891b2"],
      ["Parcheggio", "key-round", "#475569"],
    ]),
    link("ig", { label: "Instagram", icon: "camera", service: "instagram" }, "instagram"),
    link("fb", { label: "Facebook", icon: "camera", service: "facebook" }, "facebook"),
  ],
);

export const DEMO_SCREENS: Record<DemoKey, OkScreen> = { restaurant, rental, town, person, business, hotel };
