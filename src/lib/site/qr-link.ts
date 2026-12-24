/**
 * Link del generatore di QR gratuito (fase 3, docs/PIANO-SITO.md): solo
 * indirizzi web. Senza protocollo si aggiunge https:// (chi scrive
 * «www.esempio.com» intende quello). Restituisce null se non è un link valido.
 */
export function normalizeQrLink(raw: string): string | null {
  const text = raw.trim();
  if (!text || text.length > 2000 || /\s/.test(text)) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  let url: URL;
  try {
    url = new URL(withScheme);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  // Serve un nome di dominio con almeno un punto (esempio.com), o localhost.
  if (!url.hostname.includes(".") && url.hostname !== "localhost") return null;
  if (url.username || url.password) return null;
  return withScheme;
}

/** Nome del file scaricato: qr-esempio-com.png */
export function qrFileName(link: string, ext: "png" | "svg"): string {
  let host = "link";
  try {
    host = new URL(link).hostname.replace(/^www\./, "");
  } catch {}
  const safe = host.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").slice(0, 40) || "link";
  return `qr-${safe}.${ext}`;
}
