import { isValidSlug } from "@/lib/slug";
import { createPublicClient } from "@/lib/supabase/public-client";

/**
 * Disponibilità di un indirizzo per il campo del nome nel sito: la stessa
 * risposta di slug_check (anonimo), senza caricare Supabase nel browser.
 */
export async function GET(request: Request) {
  const slug = new URL(request.url).searchParams.get("n") ?? "";
  if (!isValidSlug(slug)) return Response.json({ result: "invalid" }, { headers: { "Cache-Control": "no-store" } });
  const { data, error } = await createPublicClient().rpc("slug_check", { p_slug: slug });
  return Response.json(
    { result: !error && typeof data === "string" ? data : "invalid" },
    { status: error ? 503 : 200, headers: { "Cache-Control": "no-store" } },
  );
}
