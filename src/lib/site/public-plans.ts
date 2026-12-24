import { cacheLife, cacheTag } from "next/cache";

import { createPublicClient } from "@/lib/supabase/public-client";

import { parsePlans, type Plan } from "./plans";

/**
 * Piani visibili con i prezzi, in cache per qualche ora: l'admin li aggiorna
 * subito con updateTag("plans"). Se il database non risponde la pagina si
 * disegna comunque, senza cifre (mai prezzi scritti nel codice).
 */
export async function getPublicPlans(): Promise<Plan[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("plans");
  const { data, error } = await createPublicClient().rpc("get_public_plans");
  if (error) return [];
  return parsePlans(data);
}
