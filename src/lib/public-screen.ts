import { cacheLife, cacheTag } from "next/cache";

import { createPublicClient } from "@/lib/supabase/public-client";

import { parsePublicScreen, type PublicScreen } from "./screen-data";

export * from "./screen-data";

/*
 * Lettura della schermata pubblica tramite public.get_public_screen: i
 * visitatori non leggono mai le tabelle, solo i campi pubblici dei profili
 * pubblicati. Solo server; schemi e tipi in src/lib/screen-data.ts.
 */

/**
 * Schermata pubblica di un profilo pubblicato. In cache per pochi minuti;
 * l'editor la aggiorna subito con updateTag(`profile:{slug}`).
 */
export async function getPublicScreen(slug: string): Promise<PublicScreen> {
  "use cache";
  cacheLife("minutes");
  cacheTag(`profile:${slug}`);

  const normalized = slug.toLowerCase();
  if (!/^[a-z0-9-]{1,40}$/.test(normalized)) return { status: "not_found" };

  const { data, error } = await createPublicClient().rpc("get_public_screen", { p_slug: normalized });
  if (error) throw new Error(`Lettura della schermata non riuscita: ${error.message}`);
  return parsePublicScreen(data);
}

