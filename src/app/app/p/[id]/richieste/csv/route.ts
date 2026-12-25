import { NextResponse } from "next/server";

import { csvCell } from "@/lib/editor/form-editor";
import { savedAnswersSchema } from "@/lib/tiles/form";
import { createSessionClient } from "@/lib/supabase/server-client";

/*
 * Richieste di una pagina in CSV (icona Modulo), comodo per la lista degli
 * iscritti. Legge con la sessione: la RLS risponde solo ai membri.
 */
export async function GET(_req: Request, { params }: RouteContext<"/app/p/[id]/richieste/csv">) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) return new NextResponse("Not found", { status: 404 });
  const supabase = await createSessionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) return new NextResponse("Forbidden", { status: 403 });
  const { data, error } = await supabase
    .from("form_submissions")
    .select("created_at, tile_label, status, answers")
    .eq("profile_id", id)
    .order("created_at", { ascending: false })
    .limit(5000);
  if (error) return new NextResponse("Forbidden", { status: 403 });

  const rows = (data ?? []).map((r) => ({ ...r, answers: savedAnswersSchema.safeParse(r.answers).data ?? [] }));
  // Una colonna per domanda, nell'ordine in cui compare la prima volta.
  const labels: string[] = [];
  for (const r of rows) for (const a of r.answers) if (!labels.includes(a.label)) labels.push(a.label);
  const header = ["date", "form", "status", ...labels].map(csvCell).join(",");
  const lines = rows.map((r) =>
    [
      r.created_at as string,
      r.tile_label as string,
      r.status as string,
      ...labels.map((label) => {
        const a = r.answers.find((x) => x.label === label);
        return a ? (a.type === "checkbox" ? "1" : a.value) : "";
      }),
    ]
      .map(csvCell)
      .join(","),
  );
  return new NextResponse(`\uFEFF${[header, ...lines].join("\r\n")}\r\n`, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="donkeytap-richieste-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
