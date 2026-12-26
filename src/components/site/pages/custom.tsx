import { CustomScreens } from "@/components/site/page-visuals";
import Link from "next/link";

import {
  SiteCards,
  SiteHero,
  SiteSection,
  SiteShell,
  SiteSteps,
} from "@/components/site/shell";
import { getTranslator } from "@/lib/i18n/translator";
import { sitePath, type SiteLang } from "@/lib/site/routes";

/**
 * Soluzioni su misura (decisioni di Eros del 2026-12-25): DonkeyTap è un
 * prodotto di Donkey Lab, software house e agenzia di marketing. Quattro
 * esempi di lavori su misura e due pulsanti: il sito di Donkey Lab e Contatti.
 * Nessun numero, cliente o recensione inventato.
 */
const CASES = [
  ["tables", "utensils"],
  ["rentals", "house"],
  ["crm", "briefcase"],
  ["saas", "globe"],
] as const;
const STEPS = ["one", "two", "three"] as const;

export async function CustomPage({ lang }: { lang: SiteLang }) {
  const t = await getTranslator(lang);
  const buttons = (
    <div className="site-actions">
      <a
        href="https://www.donkeylab.es"
        target="_blank"
        rel="noopener"
        className="site-button"
        data-testid="custom-lab"
      >
        {t("site.customPage.lab")}
      </a>
      <Link
        href={sitePath(lang, "contact")}
        className="site-button site-button-ghost"
        data-testid="custom-write"
      >
        {t("site.customPage.write")}
      </Link>
    </div>
  );
  return (
    <SiteShell lang={lang} page="custom" t={t}>
      <SiteHero
        eyebrow={t("site.customPage.eyebrow")}
        title={t("site.customPage.title")}
        titleEnd={t("site.customPage.titleEnd")}
        lead={t("site.customPage.lead")}
        aside={<CustomScreens />}
      >
        {buttons}
      </SiteHero>
      <SiteSection id="cases" title={t("site.customPage.casesTitle")} soft>
        <SiteCards
          items={CASES.map(([key, icon]) => ({
            key,
            icon,
            title: t(`site.customPage.cases.${key}.title`),
            text: t(`site.customPage.cases.${key}.text`),
          }))}
        />
      </SiteSection>
      <SiteSection id="steps" title={t("site.customPage.stepsTitle")}>
        <SiteSteps
          items={STEPS.map((key) => ({
            key,
            title: t(`site.customPage.steps.${key}.title`),
            text: t(`site.customPage.steps.${key}.text`),
          }))}
        />
      </SiteSection>
      <section
        className="site-band site-final"
        aria-labelledby="custom-cta-title"
      >
        <div className="site-wrap site-narrow">
          <h2 id="custom-cta-title" className="site-h2">
            {t("site.customPage.ctaTitle")}
          </h2>
          <p className="site-lead">{t("site.customPage.ctaText")}</p>
          {buttons}
        </div>
      </section>
    </SiteShell>
  );
}
