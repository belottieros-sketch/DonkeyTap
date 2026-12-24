import type { Metadata } from "next";
import Link from "next/link";

import { TileGradients, TileIcon } from "@/components/phone-screen/tile-icon";
import { DemoPhone } from "@/components/site/demo-phone";
import { NameField } from "@/components/site/name-field";
import { publicEnv } from "@/lib/env";
import { getTranslator, loadMessages } from "@/lib/i18n/translator";
import { isFinalQrBase } from "@/lib/qr";

/**
 * Home del sito (fase 2 di docs/PIANO-SITO.md): impaginazione alla Tapni,
 * partenza immediata alla Linktree, identità Donkey Lab (verde #1FA198).
 * Per ora solo in italiano; le altre lingue arrivano con la fase 4.
 * Nessun dato dinamico: la pagina si genera in anticipo ed è leggibile anche
 * senza JavaScript (il telefono interattivo si disegna nel browser).
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator("it");
  // Indicizzata solo sul dominio definitivo, mai sul sito di prova.
  const index = isFinalQrBase(publicEnv().NEXT_PUBLIC_SITE_URL);
  return {
    title: t("site.metaTitle"),
    description: t("site.metaDescription"),
    robots: { index, follow: index },
  };
}

const STEPS = ["one", "two", "three"] as const;
const AUDIENCES = [
  ["restaurant", "utensils"],
  ["rental", "house"],
  ["town", "landmark"],
  ["person", "contact"],
  ["business", "briefcase"],
] as const;
const WHY = [
  ["noApp", "globe"],
  ["sameQr", "link"],
  ["update", "clock"],
] as const;
const FAQ = ["app", "qr", "cost", "languages", "more", "privacy"] as const;
const PLAN_ITEMS = ["one", "two", "three", "four"] as const;

function Logo({ className }: { className: string }) {
  // SVG statico del marchio Donkey Lab · Digital Tap: niente next/image.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/brand/donkeytap.svg" alt="DONKEY LAB · Digital Tap" width={168} height={42} className={className} />;
}

export default async function Home() {
  const [t, messages] = await Promise.all([getTranslator("it"), loadMessages("it")]);
  const env = publicEnv();
  const site = env.NEXT_PUBLIC_SITE_URL.replace(/^https?:\/\//, "").replace(/\/$/, "");
  const supabase = { url: env.NEXT_PUBLIC_SUPABASE_URL, key: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY };
  const nameLabels = {
    field: t("site.name.field"),
    placeholder: t("site.name.placeholder"),
    submit: t("site.name.submit"),
    free: t("site.name.free"),
    taken: t("site.name.taken"),
    invalid: t("site.name.invalid"),
    checking: t("site.name.checking"),
  };

  return (
    <div lang="it" className="site">
      <TileGradients />
      <header className="site-header">
        <nav aria-label={t("site.nav.label")} className="site-nav">
          <Link href="/" aria-label={t("site.nav.home")} className="site-nav-logo">
            <Logo className="h-9 w-auto" />
          </Link>
          <Link href="/app" className="site-nav-link" data-testid="site-sign-in">
            {t("site.nav.signIn")}
          </Link>
          <Link href="/crea" className="site-button site-button-small" data-testid="site-nav-start">
            {t("site.nav.start")}
          </Link>
        </nav>
      </header>

      <main>
        <section className="site-hero site-band" aria-labelledby="site-title">
          <div className="site-wrap site-hero-grid">
            <div className="site-hero-text">
              <h1 id="site-title" className="site-title" data-testid="home-title">
                {t("site.hero.title")} <em>{t("site.hero.titleEnd")}</em>
              </h1>
              <p className="site-lead">{t("site.hero.lead")}</p>
              <NameField site={site} supabase={supabase} labels={nameLabels} testId="hero-name" />
              <p className="site-small">{t("site.hero.note")}</p>
            </div>
            <div className="site-hero-demo" aria-labelledby="demo-title">
              <h2 id="demo-title" className="site-h2 site-demo-title">
                {t("site.demo.title")}
              </h2>
              <p className="site-small">{t("site.demo.lead")}</p>
              <DemoPhone
                messages={{
                  screen: messages.screen,
                  wifi: messages.wifi,
                  owner: messages.owner,
                  report: messages.report,
                  status: messages.status,
                }}
                labels={{
                  choose: t("site.demo.choose"),
                  tabs: {
                    restaurant: t("site.demo.tabs.restaurant"),
                    rental: t("site.demo.tabs.rental"),
                    town: t("site.demo.tabs.town"),
                    person: t("site.demo.tabs.person"),
                    business: t("site.demo.tabs.business"),
                  },
                  hint: t("site.demo.hint"),
                  fake: t("site.demo.fake"),
                  video: t.raw("site.demo.video") as string,
                  videoSoon: t("site.demo.videoSoon"),
                }}
              />
            </div>
          </div>
        </section>

        <section className="site-band" aria-labelledby="how-title">
          <div className="site-wrap">
            <h2 id="how-title" className="site-h2">
              {t("site.how.title")}
            </h2>
            <ol className="site-steps">
              {STEPS.map((step, i) => (
                <li key={step} className="site-card">
                  <span className="site-step-number" aria-hidden="true">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <h3 className="site-h3">{t(`site.how.steps.${step}.title`)}</h3>
                  <p>{t(`site.how.steps.${step}.text`)}</p>
                </li>
              ))}
            </ol>
            {/* Spazio per il filmato dimostrativo (Higgsfield, a sito finito). */}
            <figure className="site-video site-video-wide" data-testid="make-video">
              <span className="site-video-play" aria-hidden="true">▶</span>
              <figcaption>
                <strong>{t("site.make.title")}</strong>
                <span>{t("site.make.caption")}</span>
              </figcaption>
            </figure>
          </div>
        </section>

        <section className="site-band site-band-soft" aria-labelledby="for-title">
          <div className="site-wrap">
            <h2 id="for-title" className="site-h2">
              {t("site.for.title")}
            </h2>
            <ul className="site-grid">
              {AUDIENCES.map(([key, icon]) => (
                <li key={key} className="site-card">
                  <TileIcon name={icon} colored className="size-8" />
                  <h3 className="site-h3">{t(`site.for.items.${key}.title`)}</h3>
                  <p>{t(`site.for.items.${key}.text`)}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="site-band" aria-labelledby="why-title">
          <div className="site-wrap">
            <h2 id="why-title" className="site-h2">
              {t("site.why.title")}
            </h2>
            <ul className="site-grid site-grid-3">
              {WHY.map(([key, icon]) => (
                <li key={key} className="site-card">
                  <TileIcon name={icon} colored className="size-8" />
                  <h3 className="site-h3">{t(`site.why.items.${key}.title`)}</h3>
                  <p>{t(`site.why.items.${key}.text`)}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="site-band site-band-soft" aria-labelledby="prices-title">
          <div className="site-wrap">
            <h2 id="prices-title" className="site-h2">
              {t("site.prices.title")}
            </h2>
            <div className="site-plans">
              {(["base", "pro"] as const).map((plan) => (
                <article key={plan} className="site-card site-plan" data-plan={plan} data-testid={`plan-${plan}`}>
                  <h3 className="site-h3">{t(`site.prices.${plan}.name`)}</h3>
                  <p className="site-plan-price">{t(`site.prices.${plan}.price`)}</p>
                  <p className="site-small">{t(`site.prices.${plan}.note`)}</p>
                  <ul className="site-plan-list">
                    {PLAN_ITEMS.map((item) => (
                      <li key={item}>{t(`site.prices.${plan}.items.${item}`)}</li>
                    ))}
                  </ul>
                  {plan === "base" ? (
                    <Link href="/crea" className="site-button" data-testid="plan-start">
                      {t("site.prices.cta")}
                    </Link>
                  ) : null}
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="site-band" aria-labelledby="faq-title">
          <div className="site-wrap site-narrow">
            <h2 id="faq-title" className="site-h2">
              {t("site.faq.title")}
            </h2>
            <div className="site-faq">
              {FAQ.map((key) => (
                <details key={key} className="site-faq-item">
                  <summary>{t(`site.faq.items.${key}.q`)}</summary>
                  <p>{t(`site.faq.items.${key}.a`)}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <section className="site-band site-final" aria-labelledby="final-title">
          <div className="site-wrap site-narrow">
            <h2 id="final-title" className="site-h2">
              {t("site.final.title")}
            </h2>
            <p className="site-lead">{t("site.final.lead")}</p>
            <NameField site={site} supabase={supabase} labels={nameLabels} testId="final-name" />
          </div>
        </section>
      </main>

      <footer className="site-footer site-band">
        <div className="site-wrap site-footer-grid">
          <div className="flex flex-col gap-2">
            <Logo className="h-9 w-auto self-start" />
            <p className="site-small">
              {t("site.footer.by")}{" "}
              <a href="https://www.donkeylab.es" className="underline underline-offset-4" data-testid="site-donkeylab">
                Donkey Lab
              </a>
            </p>
            <p className="site-small" data-testid="site-company">
              {t("site.footer.company")}
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <p className="site-small">
              {t("site.footer.contact")}:{" "}
              <a href="mailto:info@donkeytap.com" className="underline underline-offset-4">
                info@donkeytap.com
              </a>
            </p>
            <nav aria-label={t("site.footer.terms")} className="site-footer-links">
              <Link href="/privacy">{t("site.footer.privacy")}</Link>
              <Link href="/cookie">{t("site.footer.cookie")}</Link>
              <Link href="/contratto">{t("site.footer.terms")}</Link>
              <Link href="/rubrica">{t("site.footer.guest")}</Link>
            </nav>
          </div>
        </div>
      </footer>
    </div>
  );
}
