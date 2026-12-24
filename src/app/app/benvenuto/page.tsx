import Link from "next/link";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { INVITE_COOKIE } from "@/lib/editor/constants";
import { editorTranslator, getMemberships, requireUser } from "@/lib/editor/context";
import { Turnstile } from "@/components/turnstile";
import { readPendingSignup, SIGNUP_COOKIE, turnstileKeys } from "@/lib/signup";

import { startOrganization } from "../actions";
import { LoadingBlock } from "../loading-block";

export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Welcome />
    </Suspense>
  );
}

async function Welcome() {
  const { supabase, user } = await requireUser("/app/benvenuto");
  const [{ t, locale }, cookieStore] = await Promise.all([editorTranslator(), cookies()]);
  const invite = cookieStore.get(INVITE_COOKIE)?.value ?? "";
  // Registrazione libera (docs/PIANO-REGISTRAZIONE.md): niente invito, la
  // pagina scelta in /crea nasce insieme all'organizzazione.
  const pending = invite ? null : readPendingSignup(cookieStore.get(SIGNUP_COOKIE)?.value);
  // Chi ha già un'organizzazione crea le pagine lì (con il suo limite), non una seconda.
  if (pending && (await getMemberships(supabase, user.id)).length > 0) redirect("/app/nuova");
  const keys = pending ? turnstileKeys() : null;
  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.welcome.title")}</h1>
      <p className="text-muted">{t("editor.welcome.intro")}</p>
      <div className="ed-card">
        <ActionForm
          action={startOrganization}
          submitLabel={t("editor.welcome.start")}
          pendingLabel={t("editor.saving")}
          testId="welcome-form"
        >
          {pending ? (
            <>
              <input type="hidden" name="open" value="1" />
              <p className="ed-message" data-testid="welcome-open">
                {t("editor.welcome.openPage", { name: pending.name })}
              </p>
            </>
          ) : (
            <label className="ed-field">
              {t("auth.inviteCode")}
              <input className="ed-input uppercase" name="invite" defaultValue={invite} required autoComplete="off" data-testid="welcome-invite" />
            </label>
          )}
          <label className="ed-field">
            {t("editor.welcome.orgName")}
            <input className="ed-input" name="name" required maxLength={120} defaultValue={pending?.name ?? ""} data-testid="welcome-name" />
            <span className="ed-hint">{t("editor.welcome.orgNameHint")}</span>
          </label>
          <label className="ed-check">
            <input type="checkbox" name="contract" required data-testid="welcome-contract" />
            <span>
              {t("editor.welcome.contractAccept")} ·{" "}
              <Link href="/contratto" target="_blank" className="underline">
                {t("editor.welcome.contractLink")}
              </Link>
            </span>
          </label>
          {/* Anche chi era già entrato (senza passare dall'email) fa il controllo di Cloudflare. */}
          {keys ? <Turnstile siteKey={keys.siteKey} language={locale} /> : null}
        </ActionForm>
      </div>
    </div>
  );
}
