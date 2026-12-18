import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { Suspense } from "react";

import { LOCALE_COOKIE, pickLocale } from "@/lib/i18n/config";
import { getTranslator } from "@/lib/i18n/translator";

export const metadata: Metadata = {
  title: "DonkeyTap",
  robots: { index: false, follow: false },
};

/**
 * "Crea la tua pagina": ci porta il marchio DonkeyTap della versione gratuita.
 * Segnaposto finché in T2 non arriva la registrazione dei titolari.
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
  return (
    <div lang={locale} className="flex flex-col gap-3">
      <h1 className="text-3xl font-bold" data-testid="create-title">
        {t("create.title")}
      </h1>
      <p className="text-lg">{t("create.lead")}</p>
      <p className="text-muted">{t("create.soon")}</p>
    </div>
  );
}
