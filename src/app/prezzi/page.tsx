import type { Metadata } from "next";

import {
  SiteFaq,
  SiteFinal,
  SiteHero,
  SiteSection,
  SiteShell,
  siteMetadata,
} from "@/components/site/shell";
import { SiteNameField, SitePlans } from "@/components/site/widgets";
import { getTranslator } from "@/lib/i18n/translator";

/** Prezzi (fase 3, docs/PIANO-SITO.md): Base gratis per i primi 1.000, Pro in arrivo, nessuna cifra. */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator("it");
  return siteMetadata(
    t("site.pricesPage.metaTitle"),
    t("site.pricesPage.metaDescription"),
  );
}

/** Righe del confronto: [chiave, Base, Pro]. */
const ROWS = [
  ["page", true, true],
  ["qr", true, true],
  ["menu", true, true],
  ["home", true, true],
  ["languages", true, true],
  ["stats", true, true],
  ["backgrounds", true, true],
  ["customBg", false, true],
  ["noBrand", false, true],
  ["more", false, true],
] as const;
const FAQ = ["card", "after", "qr", "more"] as const;

export default async function PricesPage() {
  const t = await getTranslator("it");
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
    <SiteShell t={t}>
      <SiteHero
        title={t("site.pricesPage.title")}
        titleEnd={t("site.pricesPage.titleEnd")}
        lead={t("site.pricesPage.lead")}
      />
      <SiteSection id="plans" title={t("site.prices.title")} soft>
        <SitePlans t={t} />
      </SiteSection>
      <SiteSection id="compare" title={t("site.pricesPage.compare")}>
        <div className="site-table-wrap">
          <table className="site-table" data-testid="price-table">
            <thead>
              <tr>
                <th scope="col">{t("site.pricesPage.feature")}</th>
                <th scope="col">{t("site.prices.base.name")}</th>
                <th scope="col">{t("site.prices.pro.name")}</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map(([key, base, pro]) => (
                <tr key={key}>
                  <th scope="row">{t(`site.pricesPage.rows.${key}`)}</th>
                  <td>{mark(base)}</td>
                  <td>{mark(pro)}</td>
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
