import { checkHealth } from "@/lib/health";

/** Controllo di salute per il monitoraggio: 200 se il database risponde, 503 altrimenti. */
export async function GET() {
  const report = await checkHealth();
  return Response.json(report, {
    status: report.status === "ok" ? 200 : 503,
    headers: { "Cache-Control": "no-store" },
  });
}
