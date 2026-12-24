import type { Metadata } from "next";
import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AuthForm } from "@/app/accedi/auth-form";
import { GuestShell } from "@/components/guest/shell";
import { guestTranslator } from "@/lib/guest";
import { readPendingSignup, SIGNUP_COOKIE, turnstileKeys } from "@/lib/signup";
import { createSessionClient } from "@/lib/supabase/server-client";

export const metadata: Metadata = { title: "DonkeyTap", robots: { index: false, follow: false } };

/**
 * Registrazione libera, secondo passo: email con la verifica di Turnstile, poi
 * il codice di 6 cifre. Chi è già entrato passa subito al benvenuto.
 */
export default function Page() {
  return (
    <GuestShell>
      <Suspense fallback={<div className="ed-page" />}>
        <EmailStep />
      </Suspense>
    </GuestShell>
  );
}

async function EmailStep() {
  const pending = readPendingSignup((await cookies()).get(SIGNUP_COOKIE)?.value);
  const keys = turnstileKeys();
  if (!pending || !keys) redirect("/crea");
  const supabase = await createSessionClient();
  const { data } = await supabase.auth.getUser();
  // Già entrato: il contratto (con Turnstile) o, se ha già un'organizzazione, Nuova pagina.
  if (data.user) redirect("/app/benvenuto");

  const { t, locale } = await guestTranslator();
  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("create.emailTitle")}</h1>
      <p className="ed-message" data-testid="open-summary">
        {t("create.emailFor", { name: pending.name })}
        <br />
        <span className="break-all text-muted">/p/{pending.slug}</span>
      </p>
      <p className="text-muted">{t("create.emailIntro")}</p>
      <AuthForm
        open={{ siteKey: keys.siteKey, language: locale }}
        next="/app/benvenuto"
        team=""
        presetEmail=""
        presetInvite=""
        labels={{
          email: t("auth.email"),
          sendCode: t("auth.sendCode"),
          sending: t("auth.sending"),
          newHere: t("auth.newHere"),
          inviteCode: t("auth.inviteCode"),
          inviteHint: t("auth.inviteHint"),
          code: t("auth.code"),
          verify: t("auth.verify"),
          verifying: t("auth.verifying"),
          otherEmail: t("auth.otherEmail"),
          haveCode: t("auth.haveCode"),
          codeSent: t.raw("auth.codeSent") as string,
        }}
      />
      <p className="text-sm text-muted">
        <Link href="/crea" className="underline">
          {t("create.back")}
        </Link>
      </p>
    </div>
  );
}
