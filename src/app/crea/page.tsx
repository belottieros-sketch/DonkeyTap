import type { Metadata } from "next";
import Link from "next/link";
import { cookies, headers } from "next/headers";

import { PARTNER_CODE, REF_COOKIE } from "@/lib/editor/constants";
import { isValidSlug } from "@/lib/editor/tiles";
import { Suspense } from "react";

import { publicEnv } from "@/lib/env";
import { LOCALE_COOKIE, pickLocale } from "@/lib/i18n/config";
import { getTranslator } from "@/lib/i18n/translator";
import { TEMPLATE_KEYS, turnstileKeys } from "@/lib/signup";
import { createPublicClient } from "@/lib/supabase/public-client";

import { OpenSignupForm } from "./open-form";

export const metadata: Metadata = {
  title: "DonkeyTap",
  robots: { index: false, follow: false },
};

/**
 * "Crea la tua pagina": ci portano la home, il marchio DonkeyTap della versione
 * gratuita e il link di un partner (/crea?ref=CODICE, T6). Il codice del
 * partner vale come invito; un codice regalo apre /riscatta/{codice}. Senza
 * partner si parte dal nome della pagina (registrazione libera,
 * docs/PIANO-REGISTRAZIONE.md), se è aperta.
 */
export default function CreatePage({ searchParams }: PageProps<"/crea">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col items-center justify-center gap-6 px-6 py-12 text-center">
      {/* SVG statici del marchio: niente next/image. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/donkeytap.svg" alt="DONKEY LAB · Digital Tap" className="h-auto w-64 dark:hidden" />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/donkeytap-negativo.svg" alt="DONKEY LAB · Digital Tap" className="hidden h-auto w-64 dark:block" />
      <Suspense fallback={null}>
        <CreateText searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function CreateText({ searchParams }: Pick<PageProps<"/crea">, "searchParams">) {
  const [query, cookieStore, headerList] = await Promise.all([searchParams, cookies(), headers()]);
  const locale = pickLocale({
    query: query.lang,
    cookie: cookieStore.get(LOCALE_COOKIE)?.value,
    acceptLanguage: headerList.get("accept-language"),
  });
  const t = await getTranslator(locale);
  const fromQuery = String(Array.isArray(query.ref) ? query.ref[0] : (query.ref ?? "")).trim().toUpperCase();
  const ref = PARTNER_CODE.test(fromQuery) ? fromQuery : (cookieStore.get(REF_COOKIE)?.value ?? "");
  const partner = PARTNER_CODE.test(ref);
  const start = partner ? `/accedi?invito=${ref}` : "/accedi";

  let templates: { key: string; name: string }[] = [];
  if (!partner && turnstileKeys()) {
    const supabase = createPublicClient();
    const [{ data: status }, { data: rows }] = await Promise.all([
      supabase.rpc("open_signup_status", { p_client: null }),
      supabase.from("templates").select("key, names").eq("active", true).order("position"),
    ]);
    if (status !== "closed") {
      templates = (rows ?? [])
        .filter((row) => (TEMPLATE_KEYS as readonly string[]).includes(row.key))
        .map((row) => {
          const names = (row.names ?? {}) as Record<string, string>;
          return { key: row.key as string, name: names[locale] ?? names.en ?? row.key };
        });
    }
  }
  const env = publicEnv();

  return (
    <div lang={locale} className="flex w-full flex-col gap-4">
      <h1 className="text-3xl font-bold" data-testid="create-title">
        {t("create.title")}
      </h1>
      <p className="text-lg">{t("create.lead")}</p>
      {templates.length > 0 ? (
        <div className="text-left">
          <OpenSignupForm
            templates={templates}
            lang={locale}
            initialSlug={typeof query.nome === "string" && isValidSlug(query.nome) ? query.nome : ""}
            site={env.NEXT_PUBLIC_SITE_URL.replace(/^https?:\/\//, "")}
            supabase={{ url: env.NEXT_PUBLIC_SUPABASE_URL, key: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY }}
            labels={{
              kind: t("create.kind"),
              name: t("create.name"),
              slug: t("create.slug"),
              slugHint: t.raw("create.slugHint") as string,
              free: t("create.slugFree"),
              taken: t("create.slugTaken"),
              invalid: t("create.slugInvalid"),
              checking: t("create.slugChecking"),
              next: t("create.next"),
              pending: t("create.pending"),
              linktree: t("create.linktree"),
              linktreeHint: t("create.linktreeHint"),
            }}
          />
          <p className="mt-3 text-center text-sm text-muted">
            <Link href="/accedi" className="underline" data-testid="create-sign-in">
              {t("create.haveAccount")}
            </Link>
          </p>
        </div>
      ) : (
        <>
          <p className="text-muted" data-testid="create-note">
            {partner ? t("create.partnerNote") : t("create.soon")}
          </p>
          <Link href={start} className="ed-button" data-testid="create-start">
            {t("create.start")}
          </Link>
        </>
      )}
      <form action="/riscatta" method="get" className="flex flex-col gap-2 text-left">
        <label className="ed-field">
          {t("redeem.haveCode")}
          <span className="flex gap-2">
            <input
              className="ed-input flex-1 uppercase"
              name="codice"
              required
              autoComplete="off"
              aria-label={t("redeem.codeLabel")}
              placeholder={t("redeem.codeLabel")}
              data-testid="create-gift-code"
            />
            <button type="submit" className="ed-button" data-variant="soft">
              {t("redeem.codeGo")}
            </button>
          </span>
        </label>
      </form>
    </div>
  );
}
