"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";

import { INVITE_COOKIE } from "@/lib/editor/constants";
import { editorTranslator } from "@/lib/editor/context";
import { createSessionClient } from "@/lib/supabase/server-client";


export type AuthState =
  | { step: "email"; error?: string }
  | { step: "code"; email: string; next: string; error?: string }
  | null;

const emailSchema = z.email().max(254);

/** Solo percorsi dell'editor: niente reindirizzamenti verso altri siti. */
function safeNext(value: FormDataEntryValue | null): string {
  const next = typeof value === "string" ? value : "";
  return /^\/app(\/[A-Za-z0-9/_-]*)?$/.test(next) ? next : "/app";
}

export async function sendCode(_prev: AuthState, form: FormData): Promise<AuthState> {
  const { t } = await editorTranslator();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const invite = String(form.get("invite") ?? "").trim().toUpperCase();
  const team = String(form.get("team") ?? "").trim();
  const next = safeNext(form.get("next"));
  if (!emailSchema.safeParse(email).success) return { step: "email", error: t("auth.errorEmail") };

  const supabase = await createSessionClient();
  let createUser = false;

  if (invite) {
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
  const { t } = await editorTranslator();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const token = String(form.get("code") ?? "").replace(/\s+/g, "");
  const next = safeNext(form.get("next"));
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
