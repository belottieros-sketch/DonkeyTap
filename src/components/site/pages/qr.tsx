import Link from "next/link";

import { QrSpin } from "@/components/site/page-visuals";
import { QrGenerator } from "@/components/site/qr-generator";
import {
  SiteFaq,
  SiteHero,
  SiteSection,
  SiteShell,
} from "@/components/site/shell";
import type { SiteLang } from "@/lib/site/routes";
import { getTranslator } from "@/lib/i18n/translator";

/** Generatore di QR gratuito (fase 3): QR fisso, senza account, creato nel browser. */
const FAQ = ["expire", "change", "format"] as const;

export async function QrPage({ lang }: { lang: SiteLang }) {
  const t = await getTranslator(lang);
  return (
    <SiteShell lang={lang} page="qr" t={t}>
      <SiteHero
        title={t("site.qrPage.title")}
        titleEnd={t("site.qrPage.titleEnd")}
        lead={t("site.qrPage.lead")}
      >
        <QrGenerator
          labels={{
            label: t("site.qrPage.label"),
            placeholder: t("site.qrPage.placeholder"),
            invalid: t("site.qrPage.invalid"),
            preview: t.raw("site.qrPage.preview") as string,
            empty: t("site.qrPage.empty"),
            png: t("site.qrPage.png"),
            svg: t("site.qrPage.svg"),
            fixed: t("site.qrPage.fixed"),
          }}
        />
      </SiteHero>
      <section
        id="upsell"
        className="site-band site-band-soft"
        aria-labelledby="upsell-title"
      >
        <div className="site-wrap">
          <div className="site-spin">
            <article className="site-spin-row">
              <div className="site-spin-text">
                <h2 id="upsell-title" className="site-spin-title">
                  {t("site.qrPage.upsellTitle")}
                </h2>
                <p>{t("site.qrPage.upsellText")}</p>
                <Link
                  href="/crea"
                  className="site-button mt-2"
                  data-testid="qr-upsell"
                >
                  {t("site.qrPage.upsellCta")}
                </Link>
              </div>
              <div className="site-spin-visual">
                <QrSpin />
              </div>
            </article>
          </div>
        </div>
      </section>
      <SiteSection id="faq" title={t("site.qrPage.faqTitle")} narrow>
        <SiteFaq
          items={FAQ.map((key) => ({
            key,
            q: t(`site.qrPage.faq.${key}.q`),
            a: t(`site.qrPage.faq.${key}.a`),
          }))}
        />
      </SiteSection>
    </SiteShell>
  );
}
