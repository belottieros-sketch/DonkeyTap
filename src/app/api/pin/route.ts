import { createPublicClient } from "@/lib/supabase/public-client";

/**
 * Sblocco dei codici con il PIN della casa (C4). Il browser manda
 * {s: slug, p: pin}; il database controlla il PIN e conta gli errori per
 * rete. L'indirizzo di rete serve solo a contare i tentativi: il database lo
 * trasforma in un codice cifrato che cambia ogni giorno e non lo salva.
 */
export async function POST(request: Request) {
  const headers = { "Cache-Control": "no-store" };
  let body: unknown;
  try {
    const text = await request.text();
    if (text.length > 200) return Response.json({ status: "error" }, { status: 400, headers });
    body = JSON.parse(text);
  } catch {
    return Response.json({ status: "error" }, { status: 400, headers });
  }
  const { s, p } = (body ?? {}) as { s?: unknown; p?: unknown };
  if (typeof s !== "string" || !/^[a-z0-9-]{1,40}$/.test(s) || typeof p !== "string" || !/^\d{4,6}$/.test(p)) {
    return Response.json({ status: "wrong" }, { headers });
  }

  const client =
    request.headers.get("x-real-ip") ?? request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";

  const { data, error } = await createPublicClient().rpc("reveal_codes", { p_slug: s, p_pin: p, p_client: client });
  if (error) {
    console.error("Sblocco dei codici non riuscito", error.message);
    return Response.json({ status: "error" }, { status: 500, headers });
  }
  const result = (data ?? {}) as { status?: string; secrets?: unknown };
  if (result.status === "ok") return Response.json({ status: "ok", secrets: result.secrets ?? {} }, { headers });
  if (result.status === "wait") return Response.json({ status: "wait" }, { status: 429, headers });
  return Response.json({ status: result.status === "wrong" ? "wrong" : "error" }, { headers });
}
