import { createClient } from "@supabase/supabase-js";

import { publicEnv } from "@/lib/env";

/**
 * Client Supabase lato server con la chiave pubblica e senza sessione.
 * Vede solo ciò che le regole RLS concedono ai visitatori (ruolo `anon`).
 * Il client con sessione utente (cookie, @supabase/ssr) arriva in T2.
 */
export function createPublicClient() {
  const env = publicEnv();
  return createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
