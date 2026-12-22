import { pickLocale } from "@/lib/i18n/config";
import { getTranslator } from "@/lib/i18n/translator";
import { isBot, isQrCode, qrDestination } from "@/lib/qr";
import { getPublicScreen } from "@/lib/public-screen";
import { createPublicClient } from "@/lib/supabase/public-client";

/**
 * Indirizzo stampato nei QR (T3): conta la scansione (R5, non per i robot) e
 * apre la destinazione di adesso. Reindirizzamento temporaneo (302) e senza
 * cache: se il titolare cambia destinazione, il QR già stampato apre quella
 * nuova. Funziona anche dopo un cambio di slug.
 */
export async function GET(request: Request, ctx: RouteContext<"/q/[code]">) {
  const { code } = await ctx.params;
  if (!isQrCode(code)) return notFound();

  const { data, error } = await createPublicClient().rpc("scan_qr", {
    p_code: code.toLowerCase(),
    p_count: !isBot(request.headers.get("user-agent")),
  });
  if (error) throw new Error(`Lettura del QR non riuscita: ${error.message}`);
  const result = data as { status: string; slug?: string; tile?: string | null };
  if (result.status === "retired") return retired(request);
  if (result.status !== "ok" || !result.slug) return notFound();

  // Una scheda spenta o tolta non dà mai «non trovata»: si apre la pagina (T3, C2).
  let tile = result.tile ?? null;
  if (tile) {
    const screen = await getPublicScreen(result.slug);
    if (screen.status !== "ok" || !screen.tiles.some((candidate) => candidate.id === tile)) tile = null;
  }
  const target = new URL(qrDestination(result.slug, tile), request.url);
  return new Response(null, {
    status: 302,
    headers: {
      Location: target.toString(),
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
      "Referrer-Policy": "no-referrer",
    },
  });
}

const escape = (text: string) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** QR di una pagina o campagna eliminata (T6, P7): il codice non viene mai riassegnato. */
async function retired(request: Request) {
  const locale = pickLocale({ acceptLanguage: request.headers.get("accept-language") });
  const t = await getTranslator(locale);
  return new Response(
    `<!doctype html><html lang="${locale}"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>DonkeyTap</title><body style="font-family:system-ui,sans-serif;padding:2rem;text-align:center;max-width:28rem;margin:auto"><h1 data-testid="qr-retired">${escape(t("status.retired.title"))}</h1><p>${escape(t("status.retired.text"))}</p><p><a href="/">DonkeyTap</a></p></body></html>`,
    { status: 410, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } },
  );
}

function notFound() {
  return new Response(
    '<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>DonkeyTap</title><body style="font-family:system-ui,sans-serif;padding:2rem;text-align:center"><h1>QR</h1><p>Este código no existe. · This code does not exist. · Questo codice non esiste.</p><p><a href="/">DonkeyTap</a></p></body></html>',
    { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } },
  );
}
