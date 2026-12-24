import type { Metadata } from "next";
import Link from "next/link";

import { QrGenerator } from "@/components/site/qr-generator";
import {
  SiteFaq,
  SiteHero,
  SiteSection,
  SiteShell,
  siteMetadata,
} from "@/components/site/shell";
import { getTranslator } from "@/lib/i18n/translator";

/** Generatore di QR gratuito (fase 3): QR fisso, senza account, creato nel browser. */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator("it");
  return siteMetadata(
    t("site.qrPage.metaTitle"),
    t("site.qrPage.metaDescription"),
  );
}

const FAQ = ["expire", "change", "format"] as const;

export default async function QrPage() {
  const t = await getTranslator("it");
  return (
    <SiteShell t={t}>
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
      <SiteSection id="upsell" title={t("site.qrPage.upsellTitle")} soft narrow>
        <p className="site-lead mt-0">{t("site.qrPage.upsellText")}</p>
        <Link href="/crea" className="site-button mt-6" data-testid="qr-upsell">
          {t("site.qrPage.upsellCta")}
        </Link>
      </SiteSection>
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
