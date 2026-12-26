import {
  SiteFaq,
  SiteFinal,
  SiteHero,
  SiteSection,
  SiteShell,
} from "@/components/site/shell";
import { PlansSpin } from "@/components/site/page-visuals";
import { SiteNameField, SitePlans } from "@/components/site/widgets";
import type { SiteLang } from "@/lib/site/routes";
import { KNOWN_PLANS, type KnownPlan } from "@/lib/site/plans";
import { getPublicPlans } from "@/lib/site/public-plans";
import { getTranslator } from "@/lib/i18n/translator";

/**
 * Prezzi (decisione di Eros del 2026-12-24): Free, Pro, Business, Enterprise.
 * Prezzi e pagine comprese dal database (`plans`), testi dai file di traduzione.
 */
/** Righe del confronto: [chiave, Free, Pro, Business, Enterprise]. */
const ROWS = [
  ["page", true, true, true, true],
  ["qr", true, true, true, true],
  ["menu", true, true, true, true],
  ["home", true, true, true, true],
  ["languages", true, true, true, true],
  ["stats", true, true, true, true],
  ["backgrounds", true, true, true, true],
  ["customBg", false, true, true, true],
  ["noBrand", false, true, true, true],
  ["modules", false, true, true, true],
  ["allStats", false, false, true, true],
  ["showcase", false, false, true, true],
] as const;
const FAQ = ["card", "vat", "more", "after", "qr"] as const;

export async function PricesPage({ lang }: { lang: SiteLang }) {
  const [t, plans] = await Promise.all([getTranslator(lang), getPublicPlans()]);
  const mark = (on: boolean) => (
    <span
      className={on ? "site-yes" : "site-no"}
      title={on ? t("site.pricesPage.yes") : t("site.pricesPage.no")}
    >
      <span aria-hidden="true">{on ? "✓" : "–"}</span>
      <span className="sr-only">
        {on ? t("site.pricesPage.yes") : t("site.pricesPage.no")}
      </span>
    </span>
  );
  return (
    <SiteShell lang={lang} page="prices" t={t}>
      <SiteHero
        title={t("site.pricesPage.title")}
        titleEnd={t("site.pricesPage.titleEnd")}
        lead={t("site.pricesPage.lead")}
        aside={
          <PlansSpin
            free={t("site.prices.free.name")}
            pro={t("site.prices.pro.name")}
            business={t("site.prices.business.name")}
            noBrand={t("site.pricesPage.rows.noBrand")}
            customBg={t("site.pricesPage.rows.customBg")}
            showcase={t("site.pricesPage.rows.showcase")}
          />
        }
      />
      <SiteSection id="plans" title={t("site.prices.title")} soft>
        <SitePlans t={t} lang={lang} />
      </SiteSection>
      <SiteSection id="compare" title={t("site.pricesPage.compare")}>
        {/* Su telefono la tabella scorre di lato: raggiungibile anche da tastiera. */}
        <div
          className="site-table-wrap"
          tabIndex={0}
          role="region"
          aria-label={t("site.pricesPage.compare")}
        >
          <table className="site-table" data-testid="price-table">
            <thead>
              <tr>
                <th scope="col">{t("site.pricesPage.feature")}</th>
                {plans.map((plan) => (
                  <th key={plan.key} scope="col">
                    {t(`site.prices.${plan.key as KnownPlan}.name`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row">{t("site.pricesPage.pagesRow")}</th>
                {plans.map((plan) => (
                  <td key={plan.key} className="site-table-value">
                    {plan.maxProfiles ?? t("site.pricesPage.unlimited")}
                  </td>
                ))}
              </tr>
              {ROWS.map(([key, ...marks]) => (
                <tr key={key}>
                  <th scope="row">{t(`site.pricesPage.rows.${key}`)}</th>
                  {plans.map((plan) => (
                    <td key={plan.key}>
                      {mark(
                        marks[KNOWN_PLANS.indexOf(plan.key as KnownPlan)] ??
                          false,
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </SiteSection>
      <SiteSection id="faq" title={t("site.pricesPage.faqTitle")} soft narrow>
        <SiteFaq
          items={FAQ.map((key) => ({
            key,
            q: t(`site.pricesPage.faq.${key}.q`),
            a: t(`site.pricesPage.faq.${key}.a`),
          }))}
        />
      </SiteSection>
      <SiteFinal t={t}>
        <SiteNameField t={t} testId="final-name" />
      </SiteFinal>
    </SiteShell>
  );
}
