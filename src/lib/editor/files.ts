import type { createSessionClient } from "@/lib/supabase/server-client";

type Client = Awaited<ReturnType<typeof createSessionClient>>;

/** Cartelle {profilo}/ dei file caricati: logo, foto dei piatti, menù in PDF. */
const BUCKETS = ["logos", "menu-photos", "menu-files"] as const;

/**
 * Toglie dallo Storage i file delle pagine prima di cancellarle (T6, P7):
 * il database non può farlo da solo. Gli errori non fermano la cancellazione.
 */
export async function removeProfileFiles(supabase: Client, profileIds: string[]) {
  for (const id of profileIds) {
    for (const bucket of BUCKETS) {
      const { data } = await supabase.storage.from(bucket).list(id, { limit: 1000 });
      const names = (data ?? []).map((file) => `${id}/${file.name}`);
      if (names.length) {
        const { error } = await supabase.storage.from(bucket).remove(names);
        if (error) console.error("File non tolti dallo Storage", bucket, error.message);
      }
    }
  }
}
