import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { EDITOR_LOCALE_COOKIE, pickLocale, type Locale } from "@/lib/i18n/config";
import { getTranslator } from "@/lib/i18n/translator";
import { createSessionClient } from "@/lib/supabase/server-client";

/**
 * Livello di accesso ai dati dell'editor (T2). Ogni lettura passa dal client
 * con la sessione dell'utente: le regole RLS del database decidono cosa vede
 * e cosa modifica. Qui si controlla solo che ci sia un accesso.
 */

export type Membership = {
  organizationId: string;
  role: "owner" | "editor";
  organization: { id: string; name: string; country: string; timezone: string; currency: string };
};

/** Lingua dell'editor: cookie tecnico dt_lang, poi browser, poi spagnolo. */
export async function editorLocale(): Promise<Locale> {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);
  return pickLocale({
    query: undefined,
    // Solo la scelta fatta nell'editor (Organizzazione), poi la lingua del telefono.
    cookie: cookieStore.get(EDITOR_LOCALE_COOKIE)?.value,
    acceptLanguage: headerList.get("accept-language"),
    fallback: null,
  });
}

export async function editorTranslator() {
  const locale = await editorLocale();
  return { locale, t: await getTranslator(locale) };
}

/** Utente collegato, oppure rimanda a /accedi. */
export async function requireUser(next = "/app") {
  const supabase = await createSessionClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) redirect(`/accedi?next=${encodeURIComponent(next)}`);
  return { supabase, user: { id: data.user.id, email: data.user.email ?? "" } };
}

export async function getMemberships(supabase: Awaited<ReturnType<typeof createSessionClient>>, userId: string) {
  const { data, error } = await supabase
    .from("organization_members")
    .select("organization_id, role, organizations(id, name, country, timezone, currency)")
    .eq("user_id", userId)
    .order("created_at");
  if (error) throw new Error(`Lettura delle organizzazioni non riuscita: ${error.message}`);
  return (data ?? []).map(
    (row): Membership => ({
      organizationId: row.organization_id as string,
      role: row.role as Membership["role"],
      organization: row.organizations as unknown as Membership["organization"],
    }),
  );
}

export async function isPlatformAdmin(supabase: Awaited<ReturnType<typeof createSessionClient>>, userId: string) {
  const { data } = await supabase.from("user_settings").select("platform_role").eq("user_id", userId).maybeSingle();
  return data?.platform_role === "admin";
}

export type EditorProfile = {
  id: string;
  organizationId: string;
  slug: string;
  status: "draft" | "published" | "suspended";
  profileType: string;
  template: string | null;
  theme: string;
  background: string | null;
  defaultLanguage: Locale;
  name: Record<string, string>;
  tagline: Record<string, string>;
  logoPath: string | null;
  showcaseProfileId: string | null;
  barSave: boolean;
  barShare: boolean;
  screenId: string;
  role: Membership["role"];
  /** Bozza regalo non ancora riscattata (T6): non si pubblica. */
  pendingGift: boolean;
};

/** Profilo che l'utente può modificare, con la sua schermata; altrimenti 404. */
export async function requireProfile(id: string, nextPath: string) {
  const { supabase, user } = await requireUser(nextPath);
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const { data } = await supabase
    .from("profiles")
    .select(
      "id, organization_id, slug, status, profile_type, template, theme, background, default_language, name, tagline, logo_path, showcase_profile_id, bar_save, bar_share, screens(id)",
    )
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();
  const screens = (data.screens ?? []) as { id: string }[];
  const [{ data: member }, { data: pendingGift }] = await Promise.all([
    supabase.from("organization_members").select("role").eq("organization_id", data.organization_id).eq("user_id", user.id).maybeSingle(),
    supabase.rpc("is_pending_gift", { p_org: data.organization_id }),
  ]);
  const profile: EditorProfile = {
    id: data.id,
    organizationId: data.organization_id,
    slug: data.slug,
    status: data.status,
    profileType: data.profile_type,
    template: data.template,
    theme: data.theme,
    background: data.background,
    defaultLanguage: data.default_language,
    name: data.name ?? {},
    tagline: data.tagline ?? {},
    logoPath: data.logo_path,
    showcaseProfileId: data.showcase_profile_id,
    barSave: data.bar_save,
    barShare: data.bar_share,
    screenId: screens[0]?.id ?? "",
    role: (member?.role as Membership["role"]) ?? "editor",
    pendingGift: pendingGift === true,
  };
  return { supabase, user, profile };
}

/** Testo nella lingua predefinita del profilo, o il primo disponibile. */
export function textIn(value: Record<string, string> | null | undefined, lang: string): string {
  if (!value) return "";
  return value[lang] ?? Object.values(value)[0] ?? "";
}
