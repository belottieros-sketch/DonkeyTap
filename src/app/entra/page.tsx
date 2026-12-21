import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { AuthForm } from "@/app/accedi/auth-form";
import { signInWithProvider } from "@/app/accedi/actions";
import { GuestLanguage } from "@/components/guest/language";
import { GuestShell } from "@/components/guest/shell";
import { serverEnv } from "@/lib/env";
import { guestTranslator, safeNext } from "@/lib/guest";
import { createSessionClient } from "@/lib/supabase/server-client";

export const metadata: Metadata = { title: "DonkeyTap", robots: { index: false, follow: false } };

/**
 * Accesso dell'ospite (T5.5, U1): codice via email senza invito e, se accesi
 * (AUTH_PROVIDERS), Google e Apple. L'account serve solo per la rubrica.
 */
export default function Page({ searchParams }: PageProps<"/entra">) {
  return (
    <GuestShell>
      <Suspense fallback={<div className="ed-page" />}>
        <SignIn searchParams={searchParams} />
      </Suspense>
    </GuestShell>
  );
}

async function SignIn({ searchParams }: { searchParams: PageProps<"/entra">["searchParams"] }) {
  const query = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  const next = safeNext(one(query.next), "/rubrica");
  const supabase = await createSessionClient();
  const { data } = await supabase.auth.getUser();
  if (data.user) redirect(next);

  const { t, locale } = await guestTranslator(query.lang);
  const providers = serverEnv().AUTH_PROVIDERS;
  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("guest.signIn.title")}</h1>
      <p className="text-muted">{t("guest.signIn.intro")}</p>
      {one(query.cancellato) ? (
        <p className="ed-message" role="status" data-testid="account-deleted">
          {t("guest.signIn.deleted")}
        </p>
      ) : null}
      {one(query.errore) ? (
        <p className="ed-message" data-kind="error" role="alert" data-testid="provider-error">
          {t("guest.signIn.error")}
        </p>
      ) : null}
      {providers.length ? (
        <div className="flex flex-col gap-2" data-testid="providers">
          {providers.map((provider) => (
            <form key={provider} action={signInWithProvider}>
              <input type="hidden" name="provider" value={provider} />
              <input type="hidden" name="next" value={next} />
              <button type="submit" className="ed-button w-full" data-variant="soft" data-testid={`provider-${provider}`}>
                {provider === "google" ? (
                  // eslint-disable-next-line @next/next/no-img-element -- logo ufficiale statico
                  <img src="/brand/google.png" alt="" className="size-5" />
                ) : null}
                {t(provider === "google" ? "guest.signIn.google" : "guest.signIn.apple")}
              </button>
            </form>
          ))}
          <p className="text-center text-sm text-muted">{t("guest.signIn.orEmail")}</p>
        </div>
      ) : null}
      <AuthForm
        guest
        next={next}
        team=""
        presetEmail=""
        presetInvite=""
        labels={{
          email: t("guest.signIn.email"),
          sendCode: t("guest.signIn.sendCode"),
          sending: t("guest.signIn.sending"),
          newHere: "",
          inviteCode: "",
          inviteHint: "",
          code: t("guest.signIn.code"),
          verify: t("guest.signIn.verify"),
          verifying: t("guest.signIn.verifying"),
          otherEmail: t("guest.signIn.otherEmail"),
          haveCode: t("guest.signIn.haveCode"),
          codeSent: t.raw("guest.signIn.codeSent") as string,
        }}
      />
      <p className="text-sm text-muted" data-testid="guest-privacy">
        {t("guest.signIn.privacy")}
      </p>
      <GuestLanguage current={locale} label={t("screen.language")} />
    </div>
  );
}
