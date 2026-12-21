import { isBot } from "@/lib/qr";
import { createPublicClient } from "@/lib/supabase/public-client";

/**
 * W4: installazioni della web app ({k: "install" | "ios_guide"}), contate per
 * giorno senza pagina, persona, cookie né IP (public.record_app_event).
 */
export async function POST(request: Request) {
  const done = new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
  if (isBot(request.headers.get("user-agent"))) return done;
  let kind: unknown;
  try {
    const text = await request.text();
    if (text.length > 100) return done;
    kind = (JSON.parse(text) as { k?: unknown }).k;
  } catch {
    return done;
  }
  if (kind !== "install" && kind !== "ios_guide") return done;
  const { error } = await createPublicClient().rpc("record_app_event", { p_kind: kind });
  if (error) console.error("Conteggio dell'installazione non riuscito", error.message);
  return done;
}
