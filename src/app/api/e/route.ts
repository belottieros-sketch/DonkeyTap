import { isBot, isEventKind } from "@/lib/qr";
import { createPublicClient } from "@/lib/supabase/public-client";

/**
 * Tocchi sulla schermata pubblica (R5): Chiama, WhatsApp, link, schede, Salva,
 * Condividi. Il browser manda {s: slug, k: tipo, t: icona} con sendBeacon.
 * Nessun cookie, nessun IP salvato: il database aggiunge 1 al contatore del
 * giorno (public.record_event). Risponde sempre 204.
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
  const { s, k, t } = (body ?? {}) as { s?: unknown; k?: unknown; t?: unknown };
  if (typeof s !== "string" || !/^[a-z0-9-]{1,40}$/.test(s) || !isEventKind(k)) return done;
  const tile = typeof t === "string" && /^[0-9a-f-]{36}$/.test(t) ? t : null;

  const { error } = await createPublicClient().rpc("record_event", { p_slug: s, p_kind: k, p_tile: tile });
  if (error) console.error("Conteggio non riuscito", error.message);
  return done;
}
