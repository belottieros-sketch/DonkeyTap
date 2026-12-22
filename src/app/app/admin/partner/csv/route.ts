import { NextResponse } from "next/server";

import { createSessionClient } from "@/lib/supabase/server-client";

/*
 * Attribuzioni in CSV per l'admin (T6): base per i compensi di segnalatori e
 * agenti quando arriveranno i pagamenti. Il database risponde solo all'admin
 * con il doppio fattore (is_platform_admin).
 */

type Referral = Record<string, string | null>;
const COLUMNS = ["created_at", "organization", "organization_id", "partner_code", "partner_email", "partner_kind", "source"] as const;

function cell(value: unknown): string {
  let text = value == null ? "" : String(value);
  // Niente formule quando il file si apre in un foglio di calcolo.
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export async function GET() {
  const supabase = await createSessionClient();
  const { data, error } = await supabase.rpc("admin_list_referrals", { p_limit: 2000 });
  if (error) return new NextResponse("Forbidden", { status: 403 });
  const rows = (data ?? []) as Referral[];
  const csv = [COLUMNS.join(","), ...rows.map((r) => COLUMNS.map((c) => cell(r[c])).join(","))].join("\r\n") + "\r\n";
  return new NextResponse(`\uFEFF${csv}`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="donkeytap-attribuzioni-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
