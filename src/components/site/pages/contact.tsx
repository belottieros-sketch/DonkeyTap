import { ContactSpin } from "@/components/site/page-visuals";

import {
  SiteHero,
  SiteSection,
  SiteShell,
  TileIcon,
} from "@/components/site/shell";
import { ContactForm } from "@/components/site/contact-form";
import { getTranslator } from "@/lib/i18n/translator";
import { turnstileKeys } from "@/lib/signup";
import { CONTACT_FIELDS, CONTACT_TOPICS } from "@/lib/site/contact";
import type { SiteLang } from "@/lib/site/routes";

/**
 * Contatti: modulo «Scrivici» (fase 5, messaggi in Admin → Messaggi e per
 * email), poi email, Donkey Lab e segnaposto della società.
 */
export async function ContactPage({ lang }: { lang: SiteLang }) {
  const t = await getTranslator(lang);
  const keys = turnstileKeys();
  const [privacyBefore, privacyAfter] = t("site.contactForm.privacy", {
    link: "\u0000",
  }).split("\u0000");
  return (
    <SiteShell lang={lang} page="contact" t={t}>
      <SiteHero
        title={t("site.contactPage.title")}
        lead={t("site.contactPage.lead")}
        aside={
          <ContactSpin
            email={t("site.contactPage.emailTitle")}
            write={t("site.contactForm.title")}
          />
        }
      />
      {keys ? (
        <SiteSection id="write" title={t("site.contactForm.title")} narrow>
          <ContactForm
            lang={lang}
            siteKey={keys.siteKey}
            labels={{
              fields: Object.fromEntries(
                CONTACT_FIELDS.map((f) => [
                  f,
                  t(`site.contactForm.fields.${f}`),
                ]),
              ) as Record<(typeof CONTACT_FIELDS)[number], string>,
              topics: Object.fromEntries(
                CONTACT_TOPICS.map((k) => [
                  k,
                  t(`site.contactForm.topics.${k}`),
                ]),
              ) as Record<(typeof CONTACT_TOPICS)[number], string>,
              privacyBefore: privacyBefore ?? "",
              privacyLink: t("site.contactForm.privacyLink"),
              privacyAfter: privacyAfter ?? "",
              privacyHref: "/privacy",
              submit: t("site.contactForm.submit"),
              sending: t("site.contactForm.sending"),
              doneTitle: t("site.contactForm.doneTitle"),
              doneText: t("site.contactForm.doneText"),
              errRequired: t("site.contactForm.errRequired"),
              errInvalid: t("site.contactForm.errInvalid"),
              errPrivacy: t("site.contactForm.errPrivacy"),
            }}
          />
        </SiteSection>
      ) : null}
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
