import type { Metadata } from "next";

import {
  SiteCards,
  SiteFaq,
  SiteFinal,
  SiteHero,
  SiteMarquee,
  SiteSection,
  SiteShell,
  SiteSteps,
  SiteVideo,
  siteMetadata,
} from "@/components/site/shell";
import {
  SiteDemoPhone,
  SiteNameField,
  SitePlans,
} from "@/components/site/widgets";
import { getTranslator, loadMessages } from "@/lib/i18n/translator";

/**
 * Home del sito (fase 2 di docs/PIANO-SITO.md): impaginazione alla Tapni,
 * partenza immediata alla Linktree, identità Donkey Lab (verde #1FA198).
 * Per ora solo in italiano; le altre lingue arrivano con la fase 4.
 * Nessun dato dinamico: la pagina si genera in anticipo ed è leggibile anche
 * senza JavaScript (il telefono interattivo si disegna nel browser).
 */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator("it");
  return siteMetadata(t("site.metaTitle"), t("site.metaDescription"));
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

export default async function Home() {
  const [t, messages] = await Promise.all([
    getTranslator("it"),
    loadMessages("it"),
  ]);

  return (
    <SiteShell t={t}>
      <SiteHero
        eyebrow={t("site.heroEyebrow")}
        title={t("site.hero.title")}
        titleEnd={t("site.hero.titleEnd")}
        lead={t("site.hero.lead")}
        aside={
          <>
            <p className="site-eyebrow">{t("site.sections.demo.eyebrow")}</p>
            <h2 id="demo-title" className="sr-only">
              {t("site.demo.title")}
            </h2>
            <p className="site-small">{t("site.demo.lead")}</p>
            <SiteDemoPhone t={t} messages={messages} />
          </>
        }
      >
        <SiteNameField t={t} testId="hero-name" />
        <p className="site-small">{t("site.hero.note")}</p>
      </SiteHero>

      <SiteMarquee words={t("site.marquee").split(" · ")} />

      <SiteSection
        id="how"
        eyebrow={t("site.sections.how.eyebrow")}
        title={t("site.sections.how.title")}
        titleEnd={t("site.sections.how.titleEnd")}
      >
        <SiteSteps
          items={STEPS.map((key) => ({
            key,
            title: t(`site.how.steps.${key}.title`),
            text: t(`site.how.steps.${key}.text`),
          }))}
        />
        <SiteVideo
          title={t("site.make.title")}
          caption={t("site.make.caption")}
          testId="make-video"
        />
      </SiteSection>

      <SiteSection
        id="for"
        eyebrow={t("site.sections.for.eyebrow")}
        title={t("site.sections.for.title")}
        titleEnd={t("site.sections.for.titleEnd")}
        soft
      >
        <SiteCards
          five
          items={AUDIENCES.map(([key, icon]) => ({
            key,
            icon,
            title: t(`site.for.items.${key}.title`),
            text: t(`site.for.items.${key}.text`),
          }))}
        />
      </SiteSection>

      <SiteSection
        id="why"
        eyebrow={t("site.sections.why.eyebrow")}
        title={t("site.sections.why.title")}
        titleEnd={t("site.sections.why.titleEnd")}
      >
        <SiteCards
          three
          items={WHY.map(([key, icon]) => ({
            key,
            icon,
            title: t(`site.why.items.${key}.title`),
            text: t(`site.why.items.${key}.text`),
          }))}
        />
      </SiteSection>

      <SiteSection
        id="prices"
        eyebrow={t("site.sections.prices.eyebrow")}
        title={t("site.sections.prices.title")}
        titleEnd={t("site.sections.prices.titleEnd")}
        soft
        right
      >
        <SitePlans t={t} />
      </SiteSection>

      <SiteSection
        id="faq"
        eyebrow={t("site.sections.faq.eyebrow")}
        title={t("site.sections.faq.title")}
        titleEnd={t("site.sections.faq.titleEnd")}
        narrow
      >
        <SiteFaq
          items={FAQ.map((key) => ({
            key,
            q: t(`site.faq.items.${key}.q`),
            a: t(`site.faq.items.${key}.a`),
          }))}
        />
      </SiteSection>

      <SiteFinal t={t}>
        <SiteNameField t={t} testId="final-name" />
      </SiteFinal>
    </SiteShell>
  );
}
