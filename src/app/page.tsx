import type { Metadata } from "next";
import Link from "next/link";
import { cookies, headers } from "next/headers";
import { Suspense } from "react";

import { GuestLanguage } from "@/components/guest/language";
import { TileGradients, TileIcon } from "@/components/phone-screen/tile-icon";
import { publicEnv } from "@/lib/env";
import { LOCALE_COOKIE, pickLocale } from "@/lib/i18n/config";
import { getTranslator } from "@/lib/i18n/translator";
import { isFinalQrBase } from "@/lib/qr";

/**
 * Home di donkeytap.com (piano dominio, 2026-12-23): presentazione semplice e
 * «Crea la tua pagina». Chi arriva da un QR va direttamente alla sua pagina.
 * Il sito completo del brief (docs/BRIEF-SITO.md) la sostituirà.
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator("es");
  // Indicizzata solo sul dominio definitivo, mai sul sito di prova.
  const index = isFinalQrBase(publicEnv().NEXT_PUBLIC_SITE_URL);
  return {
    title: t("home.metaTitle"),
    description: t("home.metaDescription"),
    robots: { index, follow: index },
  };
}

export default function Home({ searchParams }: PageProps<"/">) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[34rem] flex-col">
      <Suspense fallback={<div className="min-h-dvh" />}>
        <HomeContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

const ICONS = [
  ["utensils", "menu"],
  ["wifi", "wifi"],
  ["message-circle", "whatsapp"],
  ["map-pin", "map"],
  ["star", "reviews"],
  ["clock", "hours"],
  ["images", "photos"],
  ["calendar-check", "book"],
] as const;

async function HomeContent({ searchParams }: Pick<PageProps<"/">, "searchParams">) {
  const [query, cookieStore, headerList] = await Promise.all([searchParams, cookies(), headers()]);
  const locale = pickLocale({
    query: query.lang,
    cookie: cookieStore.get(LOCALE_COOKIE)?.value,
    acceptLanguage: headerList.get("accept-language"),
  });
  const t = await getTranslator(locale);
  const how = [t("home.how.one"), t("home.how.two"), t("home.how.three")];
  const audiences = [
    ["utensils", t("home.for.restaurant")],
    ["house", t("home.for.rental")],
    ["landmark", t("home.for.town")],
    ["contact", t("home.for.person")],
  ] as const;
  const why = [t("home.why.noApp"), t("home.why.you"), t("home.why.stats"), t("home.why.languages")];

  return (
    <div lang={locale} className="flex flex-col gap-10 px-5 pt-8 pb-4">
      <TileGradients />
      <header className="flex flex-col items-center gap-5 text-center">
        {/* SVG statici del marchio: niente next/image. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/donkeytap.svg" alt="DONKEY LAB · Digital Tap" width={208} height={52} className="h-auto w-52 dark:hidden" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/donkeytap-negativo.svg" alt="DONKEY LAB · Digital Tap" width={208} height={52} className="hidden h-auto w-52 dark:block" />
        <h1 className="text-[2rem] leading-tight font-bold text-balance" data-testid="home-title">
          {t("home.title")}
        </h1>
        <p className="text-lg text-pretty text-muted">{t("home.lead")}</p>
        <Link href="/crea" className="ed-button w-full" data-testid="home-start">
          {t("home.start")}
        </Link>
        <Link href="/app" className="min-h-11 content-center text-sm font-semibold underline underline-offset-4" data-testid="home-sign-in">
          {t("home.signIn")}
        </Link>
      </header>

      <figure className="mx-auto w-full max-w-[19rem]" aria-label={t("home.phoneAlt")}>
        <div className="relative overflow-hidden rounded-[2.2rem] border-[6px] border-foreground/90 bg-[url(/sfondi/mare-scogli.webp)] bg-cover bg-center p-4 shadow-2xl">
          <div className="mb-4 rounded-2xl bg-white/75 px-4 py-3 text-left text-black backdrop-blur-md">
            <p className="font-semibold">{t("home.phoneName")}</p>
            <p className="text-sm text-green-800">● {t("home.phoneLine")}</p>
          </div>
          <ul className="grid grid-cols-4 gap-x-2 gap-y-3" aria-hidden="true">
            {ICONS.map(([icon, key]) => (
              <li key={key} className="flex min-w-0 flex-col items-center gap-1">
                <span className="grid size-14 place-items-center rounded-2xl bg-white/85 shadow-sm backdrop-blur-md">
                  <TileIcon name={icon} colored className="size-7" />
                </span>
                <span className="w-full truncate text-center text-[0.7rem] font-medium text-white [text-shadow:0_1px_3px_rgb(0_0_0/0.7)]">
                  {t(`home.icons.${key}`)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </figure>

      <section aria-labelledby="how" className="flex flex-col gap-3">
        <h2 id="how" className="text-xl font-bold">{t("home.howTitle")}</h2>
        <ol className="flex flex-col gap-3">
          {how.map((text, i) => (
            <li key={i} className="flex gap-3 rounded-2xl border border-line bg-surface p-4">
              <span className="grid size-8 shrink-0 place-items-center rounded-full bg-foreground font-bold text-background">{i + 1}</span>
              <span className="min-w-0 self-center">{text}</span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="for" className="flex flex-col gap-3">
        <h2 id="for" className="text-xl font-bold">{t("home.forTitle")}</h2>
        <ul className="flex flex-col gap-3">
          {audiences.map(([icon, text]) => (
            <li key={icon} className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4">
              <TileIcon name={icon} colored className="size-7 shrink-0" />
              <span className="min-w-0">{text}</span>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="why" className="flex flex-col gap-3">
        <h2 id="why" className="text-xl font-bold">{t("home.whyTitle")}</h2>
        <ul className="flex list-disc flex-col gap-2 pl-5">
          {why.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
        <p className="rounded-2xl border border-line bg-surface p-4 font-medium">{t("home.freeNote")}</p>
      </section>

      <div className="flex flex-col items-center gap-3 text-center">
        <Link href="/crea" className="ed-button w-full">
          {t("home.start")}
        </Link>
        <Link href="/rubrica" className="min-h-11 content-center text-sm underline underline-offset-4">
          {t("home.guest")}
        </Link>
      </div>

      <footer className="flex flex-col gap-4 border-t border-line pt-6">
        <nav className="flex flex-wrap justify-center gap-x-5 text-sm text-muted">
          <Link href="/privacy" className="min-h-11 content-center">{t("home.privacy")}</Link>
          <Link href="/cookie" className="min-h-11 content-center">{t("home.cookie")}</Link>
          <Link href="/contratto" className="min-h-11 content-center">{t("home.contract")}</Link>
        </nav>
        <GuestLanguage current={locale} label={t("screen.language")} />
      </footer>
    </div>
  );
}
