import { isBot } from "@/lib/qr";
import { readOrigin } from "@/lib/site/origin";
import { SITE_LANGS, SITE_PAGES } from "@/lib/site/routes";
import { createPublicClient } from "@/lib/supabase/public-client";

/**
 * Visite delle pagine del sito (fase 5, docs/PIANO-SITO.md). Il browser manda
 * {p: pagina, l: lingua, s: provenienza, c: campagna} con sendBeacon. Nessun
 * cookie, nessun IP salvato, robot esclusi: il database aggiunge 1 al
 * contatore del giorno (public.record_site_visit). Risponde sempre 204.
 */
export async function POST(request: Request) {
  const done = new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  if (isBot(request.headers.get("user-agent"))) return done;

  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > 300) return done;
    body = JSON.parse(text);
  } catch {
    return done;
  }
  const { p, l, s, c } = (body ?? {}) as { p?: unknown; l?: unknown; s?: unknown; c?: unknown };
  if (!(SITE_PAGES as readonly unknown[]).includes(p) || !(SITE_LANGS as readonly unknown[]).includes(l)) return done;
  const origin = readOrigin(s, c);

  const { error } = await createPublicClient().rpc("record_site_visit", {
    p_page: p as string,
    p_language: l as string,
    p_source: origin.source,
    p_campaign: origin.campaign,
  });
  if (error) console.error("Visita non contata", error.message);
  return done;
}
