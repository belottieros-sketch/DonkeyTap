import { NextResponse } from "next/server";

import { safeNext } from "@/lib/guest";
import { createSessionClient } from "@/lib/supabase/server-client";

/**
 * Ritorno da Google o Apple (T5.5): Supabase manda un codice monouso che qui
 * diventa la sessione (cookie), poi si va dove l'ospite voleva andare.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const next = safeNext(url.searchParams.get("next"), "/rubrica");
  if (code) {
    const supabase = await createSessionClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
    console.error("Ritorno dall'accesso esterno non riuscito", error.message);
  }
  return NextResponse.redirect(new URL(`/entra?errore=1&next=${encodeURIComponent(next)}`, url.origin));
}
