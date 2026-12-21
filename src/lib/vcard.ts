import { localized, type Locale } from "@/lib/i18n/config";
import type { PublicScreen } from "@/lib/public-screen";

/**
 * File contatto (vCard 3.0) di un profilo: "Salva nel telefono" senza account.
 * Contiene solo nome, descrizione, telefoni, email, sito e indirizzo della
 * schermata. Mai codici Wi-Fi, d'accesso o testi delle schede (CLAUDE.md).
 */

type OkScreen = Extract<PublicScreen, { status: "ok" }>;

/** Testo di un campo vCard: si proteggono \ , ; e gli a capo. */
export function escapeVcard(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\r?\n/g, "\\n").replace(/[,;]/g, (c) => `\\${c}`);
}

export function buildVcard(data: OkScreen, locale: Locale, pageUrl: string): string {
  const lang = data.profile.defaultLanguage;
  const text = (value: Parameters<typeof localized>[0]) => localized(value, locale, lang)?.text ?? "";
  const name = text(data.profile.name) || data.profile.slug;
  const lines = ["BEGIN:VCARD", "VERSION:3.0", `FN:${escapeVcard(name)}`, `ORG:${escapeVcard(name)}`];

  const tagline = text(data.profile.tagline);
  if (tagline) lines.push(`NOTE:${escapeVcard(tagline)}`);

  const seen = new Set<string>();
  for (const tile of data.tiles) {
    if (tile.type === "contact" && tile.action.kind === "external") {
      const href = tile.action.href;
      if (href.startsWith("tel:")) {
        // I numeri brevi (112, 118…) non vanno nel file contatto: valgono solo nel paese.
        if (href.startsWith("tel:+") && !seen.has(href)) {
          seen.add(href);
          lines.push(`TEL;TYPE=VOICE:${href.slice(4)}`);
        }
      } else if (tile.contactKind === "whatsapp") {
        const phone = `tel:+${href.replace(/\D/g, "")}`;
        if (!seen.has(phone)) {
          seen.add(phone);
          lines.push(`TEL;TYPE=CELL:${phone.slice(4)}`);
        }
      } else if (href.startsWith("mailto:") && !seen.has(href)) {
        seen.add(href);
        lines.push(`EMAIL:${escapeVcard(href.slice(7))}`);
      }
    } else if (tile.type === "link" && tile.icon === "globe" && tile.action.kind === "external" && !seen.has(tile.action.href)) {
      seen.add(tile.action.href);
      lines.push(`URL:${escapeVcard(tile.action.href)}`);
    }
  }
  lines.push(`URL:${escapeVcard(pageUrl)}`, "END:VCARD");
  return `${lines.join("\r\n")}\r\n`;
}

/** Nome del file: lettere semplici, trattini. */
export function vcardFileName(slug: string): string {
  return `${slug.replace(/[^a-z0-9-]/g, "") || "contatto"}.vcf`;
}
