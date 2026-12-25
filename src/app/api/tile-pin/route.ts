import { createPublicClient } from "@/lib/supabase/public-client";

/**
 * Codice di una sola icona (T7, L4). Il browser manda {s: slug, t: icona,
 * p: codice}; il database controlla il codice e conta gli errori per rete
 * (stessi limiti del PIN della casa). L'indirizzo di rete serve solo a contare
 * i tentativi: il database lo trasforma in un codice cifrato e non lo salva.
 */
export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > 300) return Response.json({ status: "error" }, { status: 400, headers });
    body = JSON.parse(text);
  } catch {
    return Response.json({ status: "error" }, { status: 400, headers });
  }
  const { s, t, p } = (body ?? {}) as { s?: unknown; t?: unknown; p?: unknown };
  if (
    typeof s !== "string" ||
    !/^[a-z0-9-]{1,40}$/.test(s) ||
    typeof t !== "string" ||
    !/^[0-9a-f-]{36}$/.test(t) ||
    typeof p !== "string" ||
    !/^[A-Za-z0-9]{4,20}$/.test(p)
  ) {
    return Response.json({ status: "wrong" }, { headers });
  }

  const client =
    request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";

  const { data, error } = await createPublicClient().rpc("reveal_tile", { p_slug: s, p_tile: t, p_pin: p, p_client: client });
  if (error) {
    console.error("Sblocco dell'icona non riuscito", error.message);
    return Response.json({ status: "error" }, { status: 500, headers });
  }
  const result = (data ?? {}) as { status?: string; config?: unknown };
  if (result.status === "ok") return Response.json({ status: "ok", config: result.config ?? {} }, { headers });
  if (result.status === "wait") return Response.json({ status: "wait" }, { status: 429, headers });
  return Response.json({ status: result.status === "wrong" ? "wrong" : "error" }, { headers });
}
