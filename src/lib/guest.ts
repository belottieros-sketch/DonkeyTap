import { cookies, headers } from "next/headers";

import { LOCALE_COOKIE, pickLocale, type Locale } from "@/lib/i18n/config";
import { getTranslator } from "@/lib/i18n/translator";
import type { createSessionClient } from "@/lib/supabase/server-client";

/*
 * Ospite registrato (T5.5, U1): rubrica, account e accesso. Le sue pagine
 * parlano la lingua del visitatore (come le schermate pubbliche), non quella
 * dell'editor.
 */

export async function guestLocale(query?: string | string[]): Promise<Locale> {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  return pickLocale({
    query,
    cookie: cookieStore.get(LOCALE_COOKIE)?.value,
    acceptLanguage: headerList.get("accept-language"),
  });
}

export async function guestTranslator(query?: string | string[]) {
  const locale = await guestLocale(query);
  return { locale, t: await getTranslator(locale) };
}

const SLUG = /^[a-z0-9-]{1,40}$/;

/**
 * Dove tornare dopo l'accesso: solo percorsi di DonkeyTap (editor, rubrica,
 * account), mai un altro sito.
 */
export function safeNext(value: unknown, fallback = "/app"): string {
  const next = typeof value === "string" ? value : "";
  if (/^\/app(\/[A-Za-z0-9/_-]*)?$/.test(next)) return next;
  if (next === "/rubrica" || next === "/account") return next;
  if (/^\/riscatta\/[A-Z0-9-]{4,20}$/.test(next)) return next;
  const save = /^\/rubrica\?salva=([a-z0-9-]{1,40})$/.exec(next);
  if (save && SLUG.test(save[1])) return next;
  return fallback;
}

/** Pagina della rubrica che chiede di salvare `slug` dopo l'accesso. */
export function saveNext(slug: string): string {
  return SLUG.test(slug) ? `/rubrica?salva=${slug}` : "/rubrica";
}

export function isSlug(value: unknown): value is string {
  return typeof value === "string" && SLUG.test(value);
}

/** L'utente lavora su delle pagine (membro di un'organizzazione)? T6.1: link «Le mie pagine». */
export async function worksOnPages(supabase: Awaited<ReturnType<typeof createSessionClient>>, userId: string): Promise<boolean> {
  const { count } = await supabase.from("organization_members").select("organization_id", { count: "exact", head: true }).eq("user_id", userId);
  return (count ?? 0) > 0;
}
