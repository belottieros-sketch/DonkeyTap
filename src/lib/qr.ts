import type { PublicTile } from "@/lib/screen-data";
import { screenPath } from "./paths";

/*
 * QR permanenti (T3, docs/PIANO-T3.md). Logica pura, provata in tests/unit.
 * Il codice è casuale (public.new_qr_code): 8 caratteri senza 0/o, 1/i/l.
 */

export const QR_CODE = /^[a-hjkmnp-z2-9]{8}$/;

export function isQrCode(value: string): boolean {
  return QR_CODE.test(value.toLowerCase());
}

/** Indirizzo stampato nel QR: {QR_BASE_URL}/q/{codice}. */
export function qrUrl(base: string, code: string): string {
  return `${base.replace(/\/+$/, "")}/q/${code}`;
}

/** Indirizzo breve leggibile sotto il QR, senza https:// (E5). */
export function shortQrAddress(base: string, code: string): string {
  return qrUrl(base, code).replace(/^https?:\/\//, "");
}

/**
 * Un QR è definitivo solo se punta al dominio comprato e collegato. Finché
 * QR_BASE_URL è un indirizzo di prova (Vercel, locale, prova.{dominio}), i file portano la
 * scritta "PROVA – non stampare" (regola di Eros: niente QR stampati prima
 * del dominio definitivo).
 */
export function isFinalQrBase(base: string): boolean {
  let host: string;
  try {
    host = new URL(base).hostname;
  } catch {
    return false;
  }
  return !(
    host === "localhost" ||
    /^127\.|^0\.0\.0\.0$|^\[?::1\]?$/.test(host) ||
    host.endsWith(".vercel.app") ||
    host.endsWith(".local") ||
    // Sito di prova sul dominio vero (prova.donkeytap.com): i suoi QR non si stampano.
    /^(prova|test|staging|preview)\./.test(host)
  );
}

/** Dove porta il QR adesso: la schermata o una sua scheda. */
export function qrDestination(slug: string, tile: string | null): string {
  return screenPath(slug, tile);
}

/**
 * Robot e anteprime dei link (WhatsApp, Telegram, motori di ricerca): aprono
 * il QR ma non sono persone, quindi non si contano (R5).
 */
const BOT =
  /bot\b|bot\/|crawl|spider|slurp|preview|facebookexternalhit|whatsapp|telegram|slack|discord|skype|linkedin|pinterest|embedly|curl\/|wget\/|python-requests|httpclient|go-http-client|okhttp|java\//i;

export function isBot(userAgent: string | null): boolean {
  if (!userAgent) return true;
  return BOT.test(userAgent);
}

/** Tipi di tocco contati (R5); la scansione la conta /q/{codice}. */
export const EVENT_KINDS = ["panel", "call", "whatsapp", "email", "map", "link", "save", "share"] as const;
export type EventKind = (typeof EVENT_KINDS)[number];

export function isEventKind(value: unknown): value is EventKind {
  return typeof value === "string" && (EVENT_KINDS as readonly string[]).includes(value);
}

/** Tipo di tocco per un'icona della schermata. */
export function eventKindOf(tile: PublicTile): EventKind {
  const kind = tile.action.kind;
  // Un menù conta sempre come menù, anche quando apre quello già online del locale.
  if (tile.type === "menu") return "panel";
  if (kind === "panel" || kind === "wifi" || kind === "menu" || kind === "folder" || kind === "embed" || kind === "form" || kind === "coded") return "panel";
  switch (tile.contactKind) {
    case "phone":
      return "call";
    case "whatsapp":
      return "whatsapp";
    case "email":
      return "email";
    case "map":
      return "map";
    default:
      return "link";
  }
}
