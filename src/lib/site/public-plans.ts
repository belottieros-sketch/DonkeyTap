import { cacheLife, cacheTag } from "next/cache";

import { createPublicClient } from "@/lib/supabase/public-client";

import { parsePlans, type Plan } from "./plans";

/**
 * Piani visibili con i prezzi, in cache per qualche ora: l'admin li aggiorna
 * subito con updateTag("plans"). Se il database non risponde (o la migrazione
 * non è ancora arrivata) la risposta vuota resta in cache solo pochi secondi:
 * la pagina si disegna senza cifre e riprova subito (mai prezzi nel codice).
 */
export async function getPublicPlans(): Promise<Plan[]> {
  "use cache";
  cacheTag("plans");
  const { data, error } = await createPublicClient().rpc("get_public_plans");
  const plans = error ? [] : parsePlans(data);
  // "minutes" e non "seconds": una cache troppo breve ferma la compilazione su Vercel.
  if (plans.length === 0) cacheLife("minutes");
  else cacheLife("hours");
  return plans;
}
