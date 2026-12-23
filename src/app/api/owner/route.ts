import { logoUrl } from "@/lib/screen-data";
import { createSessionClient } from "@/lib/supabase/server-client";

/**
 * Pannello del titolare (T6.1) sulla schermata pubblica: il browser lo chiede
 * solo se ha una sessione; il database risponde soltanto ai membri
 * dell'organizzazione della pagina (owner_panel), agli altri 204 senza dati.
 */
export async function GET(request: Request) {
  const headers = { "Cache-Control": "private, no-store" };
  const slug = new URL(request.url).searchParams.get("s") ?? "";
  if (!/^[a-z0-9-]{1,40}$/.test(slug)) return new Response(null, { status: 204, headers });

  const supabase = await createSessionClient();
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) return new Response(null, { status: 204, headers });
  const { data, error } = await supabase.rpc("owner_panel", { p_slug: slug });
  if (error || !data) return new Response(null, { status: 204, headers });
  const panel = data as { logo_path: string | null } & Record<string, unknown>;
  return Response.json({ ...panel, logo: logoUrl(panel.logo_path) }, { headers });
}
