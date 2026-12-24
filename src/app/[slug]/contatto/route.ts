import { pickLocale } from "@/lib/i18n/config";
import { getPublicScreen } from "@/lib/public-screen";
import { buildVcard, vcardFileName } from "@/lib/vcard";
import { screenPath } from "@/lib/paths";

/**
 * "Salva nel telefono" (barra, Salva): file contatto del profilo, senza account.
 * Nessun codice Wi-Fi o d'accesso (lo controlla tests/unit/vcard.test.ts).
 */
export async function GET(request: Request, ctx: RouteContext<"/[slug]/contatto">) {
  const { slug } = await ctx.params;
  const data = await getPublicScreen(slug);
  if (data.status !== "ok") return new Response("Not found", { status: 404 });

  const url = new URL(request.url);
  const locale = pickLocale({
    query: url.searchParams.get("lang") ?? undefined,
    cookie: undefined,
    acceptLanguage: request.headers.get("accept-language"),
    fallback: data.profile.defaultLanguage,
  });
  const body = buildVcard(data, locale, `${url.origin}${screenPath(data.profile.slug)}`);
  return new Response(body, {
    headers: {
      "Content-Type": "text/vcard; charset=utf-8",
      "Content-Disposition": `attachment; filename="${vcardFileName(data.profile.slug)}"`,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}
