import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";

import { publicEnv } from "@/lib/env";

/**
 * Client Supabase con la sessione dell'utente (cookie, @supabase/ssr), solo
 * con la chiave pubblica: vede e modifica solo ciò che le regole RLS
 * concedono a quell'account. Mai la chiave segreta nell'app.
 */
export async function createSessionClient() {
  const env = publicEnv();
  const cookieStore = await cookies();
  // Il client legge l'ora (scadenza della sessione): solo durante la richiesta,
  // mai nel guscio statico né nei prefetch (cacheComponents).
  await io();
  return createServerClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          for (const { name, value, options } of list) cookieStore.set(name, value, options);
        } catch {
          // Nei Server Component i cookie non si scrivono: li aggiorna il proxy.
        }
      },
    },
  });
}
