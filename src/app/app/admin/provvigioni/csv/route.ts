import { commissionsCsv, type CommissionRow } from "@/lib/commissions";
import { createSessionClient } from "@/lib/supabase/server-client";

/* CSV delle provvigioni per il commercialista: solo admin con doppio fattore (lo controlla la funzione). */
export async function GET() {
  const supabase = await createSessionClient();
  const { data, error } = await supabase.rpc("admin_list_commissions", { p_status: "", p_partner: null });
  if (error) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response("\uFEFF" + commissionsCsv((data ?? []) as CommissionRow[]), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="provvigioni-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
