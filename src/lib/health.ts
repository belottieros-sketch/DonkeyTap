import { connection } from "next/server";

import { createPublicClient } from "@/lib/supabase/public-client";
import { appVersion } from "@/lib/version";

export type HealthReport = {
  status: "ok" | "degraded";
  database: "ok" | "error";
  version: string;
};

/** Controlla che l'app raggiunga il database. Non espone dettagli dell'errore. */
export async function checkHealth(): Promise<HealthReport> {
  // Sempre al momento della richiesta, mai durante la build.
  await connection();
  let database: HealthReport["database"] = "error";
  try {
    const { data, error } = await createPublicClient().rpc("health");
    database = !error && data === "ok" ? "ok" : "error";
  } catch {
    database = "error";
  }
  return {
    status: database === "ok" ? "ok" : "degraded",
    database,
    version: appVersion(),
  };
}
