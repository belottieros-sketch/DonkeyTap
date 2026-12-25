"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import type { ActionState } from "@/components/editor/action-form";
import { linktreeUrl } from "@/lib/editor/linktree";
import { isValidSlug } from "@/lib/editor/tiles";
import { guestTranslator } from "@/lib/guest";
import { isLocale, LOCALE_COOKIE } from "@/lib/i18n/config";
import { SIGNUP_COOKIE, SIGNUP_MAX_AGE, TEMPLATE_KEYS, turnstileKeys, writePendingSignup } from "@/lib/signup";
import { readOrigin } from "@/lib/site/origin";
import { createPublicClient } from "@/lib/supabase/public-client";

/**
 * Registrazione libera, primo passo (docs/PIANO-REGISTRAZIONE.md): tipo, nome
 * e indirizzo. Niente si salva nel database: il cookie tecnico li porta fino
 * al benvenuto, dove nascono organizzazione e pagina.
 */
export async function startOpenSignup(_prev: ActionState, form: FormData): Promise<ActionState> {
  // La lingua della pagina /crea (anche da ?lang=…) vale per tutto il percorso.
  const chosen = String(form.get("lang") ?? "");
  const { t, locale } = await guestTranslator(isLocale(chosen) ? chosen : undefined);
  if (!turnstileKeys()) return { error: t("create.errorClosed") };
  const template = String(form.get("template") ?? "");
  const name = String(form.get("name") ?? "").trim();
  const slug = String(form.get("slug") ?? "").trim().toLowerCase();
  if (!(TEMPLATE_KEYS as readonly string[]).includes(template)) return { error: t("create.errorGeneric") };
  if (name.length < 1 || name.length > 80) return { error: t("create.errorName") };
  if (!isValidSlug(slug)) return { error: t("create.slugInvalid") };
  // Facoltativa (T7, L12): la pagina Linktree si importa dopo il benvenuto.
  const rawLinktree = String(form.get("linktree") ?? "").trim();
  const linktree = rawLinktree ? linktreeUrl(rawLinktree) : null;
  if (rawLinktree && !linktree) return { error: t("create.errorLinktree") };

  const supabase = createPublicClient();
  const [{ data: check }, { data: status }] = await Promise.all([
    supabase.rpc("slug_check", { p_slug: slug }),
    supabase.rpc("open_signup_status", { p_client: null }),
  ]);
  if (status === "closed") return { error: t("create.errorClosed") };
  if (check !== "ok") return { error: t("create.slugTaken") };

  // Provenienza della visita (fase 5): solo per contare la registrazione.
  const origin = readOrigin(form.get("src"), form.get("cmp"));
  const cookieStore = await cookies();
  cookieStore.set(LOCALE_COOKIE, locale, { path: "/", sameSite: "lax", maxAge: 60 * 60 * 24 * 365 });
  cookieStore.set(
    SIGNUP_COOKIE,
    writePendingSignup({
      template: template as (typeof TEMPLATE_KEYS)[number],
      name,
      slug,
      lang: locale,
      src: origin.source,
      cmp: origin.campaign,
      ...(linktree ? { linktree } : {}),
    }),
    { httpOnly: true, sameSite: "lax", secure: true, path: "/", maxAge: SIGNUP_MAX_AGE },
  );
  redirect("/crea/email");
}
