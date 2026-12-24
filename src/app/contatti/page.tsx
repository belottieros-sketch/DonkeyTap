import type { Metadata } from "next";

import {
  SiteHero,
  SiteSection,
  SiteShell,
  TileIcon,
  siteMetadata,
} from "@/components/site/shell";
import { getTranslator } from "@/lib/i18n/translator";

/** Contatti (fase 3): email, Donkey Lab, segnaposto della società. Il modulo arriva con la fase 5. */
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator("it");
  return siteMetadata(
    t("site.contactPage.metaTitle"),
    t("site.contactPage.metaDescription"),
  );
}

export default async function ContactPage() {
  const t = await getTranslator("it");
  return (
    <SiteShell t={t}>
      <SiteHero
        title={t("site.contactPage.title")}
        lead={t("site.contactPage.lead")}
      />
      <SiteSection id="contact" title={t("site.contactPage.emailTitle")} soft>
        <ul className="site-grid">
          <li className="site-card">
            <TileIcon name="mail" colored className="size-8" />
            <h3 className="site-h3">{t("site.contactPage.emailTitle")}</h3>
            <p>{t("site.contactPage.emailText")}</p>
            <p className="mt-3">
              <a
                href="mailto:info@donkeytap.com"
                className="site-link"
                data-testid="contact-email"
              >
                info@donkeytap.com
              </a>
            </p>
          </li>
          <li className="site-card">
            <TileIcon name="globe" colored className="size-8" />
            <h3 className="site-h3">{t("site.contactPage.labTitle")}</h3>
            <p>{t("site.contactPage.labText")}</p>
            <p className="mt-3">
              <a
                href="https://www.donkeylab.es"
                className="site-link"
                data-testid="contact-lab"
              >
                {t("site.contactPage.labLink")}
              </a>
            </p>
          </li>
          <li className="site-card">
            <TileIcon name="briefcase" colored className="size-8" />
            <h3 className="site-h3">{t("site.contactPage.partnersTitle")}</h3>
            <p>{t("site.contactPage.partnersText")}</p>
          </li>
          <li className="site-card">
            <TileIcon name="file-text" colored className="size-8" />
            <h3 className="site-h3">{t("site.contactPage.companyTitle")}</h3>
            <p data-testid="contact-company">{t("site.footer.company")}</p>
          </li>
        </ul>
      </SiteSection>
    </SiteShell>
  );
}
