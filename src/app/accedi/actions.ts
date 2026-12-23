"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { INVITE_COOKIE } from "@/lib/editor/constants";
import { editorTranslator } from "@/lib/editor/context";
import { serverEnv } from "@/lib/env";
import { guestTranslator, safeNext } from "@/lib/guest";
import { clientNetwork, verifyTurnstile } from "@/lib/signup";
import { createSessionClient } from "@/lib/supabase/server-client";


export type AuthState =
  | { step: "email"; error?: string }
  | { step: "code"; email: string; next: string; error?: string }
  | null;

const emailSchema = z.email().max(254);


/** Testi nella lingua giusta: ospite (pagine pubbliche) o editor. */
async function translatorFor(form: FormData) {
  return form.get("guest") === "1" || form.get("open") === "1" ? guestTranslator() : editorTranslator();
}

export async function sendCode(_prev: AuthState, form: FormData): Promise<AuthState> {
  const { t } = await translatorFor(form);
  const guest = form.get("guest") === "1";
  const open = form.get("open") === "1";
  const fallback = guest ? "/rubrica" : "/app";
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const invite = String(form.get("invite") ?? "").trim().toUpperCase();
  const team = String(form.get("team") ?? "").trim();
  const next = safeNext(form.get("next"), fallback);
  if (!emailSchema.safeParse(email).success) return { step: "email", error: t("auth.errorEmail") };

  const supabase = await createSessionClient();
  // L'ospite (T5.5, U1) si registra senza invito: l'account serve solo per la
  // rubrica. Per creare pagine resta obbligatorio il codice d'invito (benvenuto).
  let createUser = guest;

  if (open) {
    // Registrazione libera (docs/PIANO-REGISTRAZIONE.md): prima Turnstile, poi
    // interruttore e limiti; il database li ricontrolla alla creazione.
    const network = clientNetwork(await headers());
    if (!(await verifyTurnstile(String(form.get("turnstile") ?? ""), network))) {
      return { step: "email", error: t("create.errorRobot") };
    }
    const { data: status } = await supabase.rpc("open_signup_status", { p_client: network });
    if (status === "closed") return { step: "email", error: t("create.errorClosed") };
    if (status === "wait") return { step: "email", error: t("create.errorWait") };
    createUser = true;
  } else if (invite) {
    const { data } = await supabase.rpc("invite_code_valid", { p_code: invite });
    if (data !== true) return { step: "email", error: t("auth.errorInvite") };
    (await cookies()).set(INVITE_COOKIE, invite, {
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/app",
      maxAge: 60 * 60,
    });
    createUser = true;
  } else if (team) {
    // Link d'invito di un collaboratore: l'account nuovo si crea solo per l'email invitata.
    const { data } = await supabase.rpc("get_org_invitation", { p_token: team });
    if (data && (data as { email: string }).email === email) createUser = true;
  }

  const { error } = await supabase.auth.signInWithOtp({ email, options: { shouldCreateUser: createUser } });
  if (error) {
    if (error.status === 429) return { step: "email", error: t("auth.errorRate") };
    if (!createUser && /signup|not allowed|not found/i.test(error.message)) {
      return { step: "email", error: t("auth.errorNoAccount") };
    }
    console.error("Invio del codice non riuscito", error.status, error.message);
    // 500 da /otp: di solito l'email non parte (SMTP), non un errore di chi scrive.
    return { step: "email", error: (error.status ?? 0) >= 500 ? t("auth.errorSend") : t("auth.errorGeneric") };
  }
  return { step: "code", email, next };
}

export async function verifyCode(prev: AuthState, form: FormData): Promise<AuthState> {
  const { t } = await translatorFor(form);
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const fallback = form.get("guest") === "1" ? "/rubrica" : "/app";
  const token = String(form.get("code") ?? "").replace(/\s+/g, "");
  const next = safeNext(form.get("next"), fallback);
  if (!emailSchema.safeParse(email).success) return { step: "email", error: t("auth.errorEmail") };
  if (!/^\d{6}$/.test(token)) return { step: "code", email, next, error: t("auth.errorCode") };

  const supabase = await createSessionClient();
  const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
  if (error) {
    if (error.status === 429) return { step: "code", email, next, error: t("auth.errorRate") };
    return { step: "code", email, next, error: t("auth.errorCode") };
  }
  redirect(next);
}

export async function signOut() {
  const supabase = await createSessionClient();
  await supabase.auth.signOut();
  redirect("/accedi");
}

/** Uscita dell'ospite: torna alla pagina per entrare. */
export async function guestSignOut() {
  const supabase = await createSessionClient();
  await supabase.auth.signOut();
  redirect("/entra");
}

/**
 * Accesso con Google o Apple (T5.5): solo i servizi accesi in AUTH_PROVIDERS
 * e impostati nel pannello di Supabase. Al ritorno passa da /auth/callback.
 */
export async function signInWithProvider(form: FormData) {
  const provider = String(form.get("provider") ?? "");
  const next = safeNext(form.get("next"), "/rubrica");
  const env = serverEnv();
  if (provider !== "google" && provider !== "apple") redirect("/entra");
  if (!env.AUTH_PROVIDERS.includes(provider)) redirect("/entra");
  const supabase = await createSessionClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider,
    options: { redirectTo: `${env.NEXT_PUBLIC_SITE_URL}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) {
    console.error("Accesso esterno non riuscito", provider, error?.message);
    redirect(`/entra?errore=1&next=${encodeURIComponent(next)}`);
  }
  redirect(data.url);
}
