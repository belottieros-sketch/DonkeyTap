import { createSessionClient } from "@/lib/supabase/server-client";

/** Esportazione dei dati dell'account (privacy): un file JSON da salvare. */
export async function GET() {
  const supabase = await createSessionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new Response(null, { status: 303, headers: { Location: "/entra?next=%2Faccount" } });
  const { data, error } = await supabase.rpc("export_my_data");
  if (error) return new Response("Esportazione non riuscita", { status: 500 });
  const day = new Date().toISOString().slice(0, 10);
  return new Response(JSON.stringify(data, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="donkeytap-dati-${day}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
