import { z } from "zod";

import { blocksSchema } from "./blocks";
import { embedConfigSchema } from "./embed";
import { formConfigSchema } from "./form";

/**
 * Link ammessi (CLAUDE.md): solo https, tel, mailto e gli indirizzi https di
 * WhatsApp e delle mappe. Stessa regola del database
 * (public.is_valid_tile_config): qui è la prima difesa, lì l'ultima.
 */

const HTTPS_URL = /^https:\/\/[A-Za-z0-9.-]+(:\d+)?(\/[^\s<>"]*)?$/;
const PHONE = /^\+[1-9]\d{6,14}$/;
/** Numero da chiamare: internazionale, oppure breve (112, 118, 1522, 116117). */
const CALL = /^(\+[1-9]\d{6,14}|[1-9]\d{2,5})$/;
const EMAIL = /^[^@\s<>"]+@[^@\s<>"]+\.[A-Za-z]{2,}$/;
const SITE_PDF = /^\/[a-z0-9][a-z0-9/._-]*\.pdf$/;

export function isAllowedHttpsUrl(value: string): boolean {
  return value.length <= 2000 && HTTPS_URL.test(value);
}

const httpsUrl = z.string().refine(isAllowedHttpsUrl, "Solo indirizzi https");
const localized = z.record(z.string(), z.string().min(1));

/** Pulsante di una scheda: https, tel, mailto o una schermata DonkeyTap (/p/{slug}). */
export function isAllowedButtonHref(value: string): boolean {
  if (value.length > 2000) return false;
  if (value.startsWith("tel:")) return CALL.test(value.slice(4));
  if (value.startsWith("mailto:")) return EMAIL.test(value.slice(7));
  if (value.startsWith("/")) return /^\/p\/[a-z0-9-]{1,40}$/.test(value);
  return isAllowedHttpsUrl(value);
}

/** Pulsanti di una scheda: uno per ufficio basta anche a un Comune (Eros, 2026-12-21). */
export const MAX_PANEL_BUTTONS = 12;

const panelButton = z.object({
  label: localized,
  href: z.string().refine(isAllowedButtonHref, "Pulsante non ammesso"),
});

// Stessa regola del database: niente caratteri di controllo, lunghezze per protezione.
const NO_CONTROL = /^[^\u0000-\u001f\u007f]*$/;
const wifi = z
  .object({
    ssid: z.string().min(1).max(32).regex(NO_CONTROL),
    password: z.string().max(63).regex(NO_CONTROL).optional().default(""),
    security: z.enum(["WPA", "WEP", "nopass"]),
  })
  .refine(
    (w) =>
      w.security === "WPA"
        ? w.password.length >= 8
        : w.security === "WEP"
          ? w.password.length >= 5 && w.password.length <= 26
          : w.password === "",
    "Password non valida per la protezione scelta",
  );

export const tileConfigSchemas = {
  // https, oppure una schermata DonkeyTap (/p/{slug}: G1, una casa dalla vetrina).
  link: z.object({
    url: z.string().refine((v) => isAllowedHttpsUrl(v) || /^\/p\/[a-z0-9-]{1,40}$/.test(v), "Link non ammesso"),
  }),
  contact: z.discriminatedUnion("kind", [
    z.object({ kind: z.literal("phone"), value: z.string().regex(CALL) }),
    z.object({ kind: z.literal("whatsapp"), value: z.string().regex(PHONE) }),
    z.object({ kind: z.literal("email"), value: z.string().max(254).regex(EMAIL) }),
    z.object({ kind: z.literal("map"), value: z.string().min(1).max(300), url: httpsUrl.optional() }),
  ]),
  // Testo (T1) e blocchi (T5: contatti, orari, calendario, elenco, avviso, testo), entrambi facoltativi.
  panel: z.object({ body: localized.optional(), blocks: blocksSchema.optional(), buttons: z.array(panelButton).max(MAX_PANEL_BUTTONS).optional() }),
  wifi,
  // T4: il contenuto del menù sta nelle sue tabelle (menus, menu_sections, menu_items);
  // `url`: il menù che il locale ha già online, aperto al posto della scheda.
  menu: z.object({ url: httpsUrl.optional() }).strict(),
  // T7: cartella (L1), le icone dentro hanno parent_id; contenuto incorporato (L3).
  folder: z.object({}).strict(),
  embed: embedConfigSchema,
  // Icona Modulo: richiesta, prenotazione, iscrizione o domande del titolare.
  form: formConfigSchema,
  file: z.object({
    url: z
      .string()
      .refine((v) => !v.includes("..") && (isAllowedHttpsUrl(v) || SITE_PDF.test(v)), "File non ammesso"),
  }),
} as const;

export type TileType = keyof typeof tileConfigSchemas;
export type TileConfig<T extends TileType> = z.infer<(typeof tileConfigSchemas)[T]>;
export type ContactConfig = TileConfig<"contact">;

export function isTileType(value: string): value is TileType {
  return Object.hasOwn(tileConfigSchemas, value);
}

/** Indirizzo di un contatto: tel, WhatsApp (wa.me), mailto o mappa https. */
export function contactHref(config: ContactConfig): string {
  switch (config.kind) {
    case "phone":
      return `tel:${config.value}`;
    case "whatsapp":
      return `https://wa.me/${config.value.replace(/\D/g, "")}`;
    case "email":
      return `mailto:${config.value}`;
    case "map":
      return (
        config.url ??
        `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(config.value)}`
      );
  }
}

/** Controllo finale su un indirizzo prima di metterlo nella pagina. */
export function isAllowedHref(href: string): boolean {
  if (href.startsWith("tel:")) return CALL.test(href.slice(4));
  if (href.startsWith("mailto:")) return EMAIL.test(href.slice(7));
  if (href.startsWith("/")) return SITE_PDF.test(href) || /^\/p\/[a-z0-9-]+(\/[A-Za-z0-9_/-]*)?$/.test(href);
  return isAllowedHttpsUrl(href);
}
