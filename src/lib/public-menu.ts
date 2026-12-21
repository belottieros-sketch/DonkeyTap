import { cacheLife, cacheTag } from "next/cache";

import { parsePublicMenu, type PublicMenu } from "@/lib/menu/menu-data";
import { createPublicClient } from "@/lib/supabase/public-client";

/**
 * Menù di un profilo pubblicato (T4), tramite public.get_public_menu. Stessa
 * cache della schermata: l'editor la aggiorna con updateTag(`profile:{slug}`).
 */
export async function getPublicMenu(slug: string, tileId: string): Promise<PublicMenu | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag(`profile:${slug}`);

  if (!/^[a-z0-9-]{1,40}$/.test(slug) || !/^[0-9a-f-]{36}$/.test(tileId)) return null;
  const { data, error } = await createPublicClient().rpc("get_public_menu", { p_slug: slug, p_tile: tileId });
  if (error) throw new Error(`Lettura del menù non riuscita: ${error.message}`);
  return parsePublicMenu(data);
}
