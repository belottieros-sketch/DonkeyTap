"use client";

import { createBrowserClient } from "@supabase/ssr";

/**
 * Client Supabase nel browser con la sessione dei cookie: serve solo per
 * caricare il logo direttamente nello Storage (le regole RLS controllano chi
 * può scrivere nella cartella del profilo).
 */
export function createBrowserSessionClient(url: string, publishableKey: string) {
  return createBrowserClient(url, publishableKey);
}
