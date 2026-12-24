import { cacheLife, cacheTag } from "next/cache";

import { createPublicClient } from "@/lib/supabase/public-client";

export type LicenceCounter = { total: number; given: number };

/**
 * Contatore delle licenze gratuite (pagine «fondatore» su un totale scelto
 * dall'admin), in cache per pochi minuti. Se il database non risponde: null,
 * e la finestra si mostra senza numeri (mai numeri inventati).
 */
export async function getFreeLicences(): Promise<LicenceCounter | null> {
  "use cache";
  cacheTag("licences");
  const { data, error } = await createPublicClient().rpc("get_free_licences");
  const row = data as { total?: unknown; given?: unknown } | null;
  if (error || !row || typeof row.total !== "number" || typeof row.given !== "number") {
    // "minutes" e non "seconds": una cache troppo breve ferma la compilazione su Vercel.
    cacheLife("minutes");
    return null;
  }
  cacheLife("minutes");
  return { total: row.total, given: row.given };
}
