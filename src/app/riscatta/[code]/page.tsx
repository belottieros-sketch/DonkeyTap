import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Gift } from "lucide-react";

import { ActionForm } from "@/components/editor/action-form";
import { GuestLanguage } from "@/components/guest/language";
import { GuestShell } from "@/components/guest/shell";
import { guestTranslator } from "@/lib/guest";
import { normalizeGiftCode } from "@/lib/partners";
import { logoUrl } from "@/lib/screen-data";
import { createSessionClient } from "@/lib/supabase/server-client";

import { redeemGift } from "../actions";

export const metadata: Metadata = { title: "DonkeyTap", robots: { index: false, follow: false } };

/*
 * Riscatto di una bozza regalo (T6): anteprima delle pagine preparate,
 * accesso (o registrazione: il codice regalo vale come invito), contratto e
 * riscatto. Il codice è nell'indirizzo: la pagina non si indicizza.
 */

type Draft = {
  status: string;
  organization?: string;
  profiles?: { id: string; name: Record<string, string>; type: string; default_language: string; logo_path: string | null }[];
};

export default function Page({ params, searchParams }: PageProps<"/riscatta/[code]">) {
  return (
    <GuestShell>
      <Suspense fallback={<div className="ed-page" />}>
        <Redeem params={params} searchParams={searchParams} />
      </Suspense>
    </GuestShell>
  );
}

async function Redeem({ params, searchParams }: Pick<PageProps<"/riscatta/[code]">, "params" | "searchParams">) {
  const [{ code: raw }, query] = await Promise.all([params, searchParams]);
  const code = normalizeGiftCode(raw);
  // Link con il punto finale o in minuscolo: si passa all'indirizzo pulito.
  if (code !== raw && code.length >= 4) redirect(`/riscatta/${code}`);
  const supabase = await createSessionClient();
  const [{ t, locale }, { data: draftData }, { data: userData }] = await Promise.all([
    guestTranslator(query.lang),
    supabase.rpc("get_gift_draft", { p_code: code }),
    supabase.auth.getUser(),
  ]);
  const draft = (draftData ?? { status: "not_found" }) as Draft;
  const user = userData.user;
  const here = `/riscatta/${encodeURIComponent(code)}`;
  const problem =
    draft.status === "not_found" ? "redeem.notFound" : draft.status === "expired" ? "redeem.expired" : draft.status === "redeemed" ? "redeem.redeemed" : null;

  return (
    <div className="ed-page">
      <h1 className="flex items-center gap-2 text-2xl font-bold">
        <Gift aria-hidden="true" className="size-6 shrink-0" />
        {t("redeem.title")}
      </h1>
      {problem ? (
        <p className="ed-message" data-kind="error" role="alert" data-testid="redeem-problem" data-status={draft.status}>
          {t(problem)}
        </p>
      ) : (
        <>
          <p data-testid="redeem-intro">{t("redeem.intro", { organization: draft.organization ?? "" })}</p>
          {draft.profiles?.length ? (
            <section className="ed-card">
              <h2 className="font-semibold">{t("redeem.pages")}</h2>
              <ul className="flex flex-col gap-2" data-testid="redeem-pages">
                {draft.profiles.map((profile) => {
                  const logo = logoUrl(profile.logo_path);
                  const name = profile.name[profile.default_language] ?? Object.values(profile.name)[0] ?? "";
                  return (
                    <li key={profile.id} className="flex items-center gap-3">
                      {logo ? (
                        // Logo già ridotto a 512 px al caricamento.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={logo} alt="" className="size-10 rounded-xl object-cover" />
                      ) : (
                        <span aria-hidden="true" className="size-10 rounded-xl bg-surface" />
                      )}
                      <span className="min-w-0 break-words font-medium">{name}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}
          {user ? (
            <div className="ed-card">
              <p className="text-sm text-muted">{t("redeem.signedAs", { email: user.email ?? "" })}</p>
              <ActionForm
                action={redeemGift.bind(null, code)}
                submitLabel={t("redeem.redeem")}
                pendingLabel={t("editor.saving")}
                testId="redeem-form"
              >
                <label className="ed-check">
                  <input type="checkbox" name="contract" required data-testid="redeem-contract" />
                  <span>
                    {t("editor.welcome.contractAccept")} ·{" "}
                    <Link href="/contratto" target="_blank" className="underline">
                      {t("editor.welcome.contractLink")}
                    </Link>
                  </span>
                </label>
              </ActionForm>
            </div>
          ) : (
            <Link
              href={`/accedi?invito=${encodeURIComponent(code)}&next=${encodeURIComponent(here)}`}
              className="ed-button"
              data-testid="redeem-sign-in"
            >
              {t("redeem.signIn")}
            </Link>
          )}
        </>
      )}
      <GuestLanguage current={locale} label={t("screen.language")} />
    </div>
  );
}
