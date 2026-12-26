import { LicenceRing } from "@/components/site/page-visuals";
import { LicenceCount } from "@/components/site/licence-popup";
import { LicenceForm } from "@/components/site/licence-form";
import {
  SiteHero,
  SiteSection,
  SiteShell,
  TileIcon,
} from "@/components/site/shell";
import { getTranslator } from "@/lib/i18n/translator";
import { turnstileKeys } from "@/lib/signup";
import { BUSINESS_TYPES, LICENCE_FIELDS } from "@/lib/site/licence";
import { getFreeLicences } from "@/lib/site/public-licences";
import type { SiteLang } from "@/lib/site/routes";

/**
 * Richiesta di licenza gratuita (decisioni di Eros del 2026-12-24): contatore
 * vero, passaggi e modulo con i dati essenziali dell'azienda. Le richieste
 * vanno in Admin → Licenze; l'admin approva e manda il codice fondatore.
 */
export async function LicencePage({ lang }: { lang: SiteLang }) {
  const [t, counter] = await Promise.all([
    getTranslator(lang),
    getFreeLicences(),
  ]);
  const keys = turnstileKeys();
  const [privacyBefore, privacyAfter] = t("site.licence.privacy", {
    link: "\u0000",
  }).split("\u0000");
  const steps = ["one", "two", "three"] as const;
  return (
    <SiteShell lang={lang} page="licence" t={t}>
      <SiteHero
        eyebrow={t("site.licence.eyebrow")}
        title={t("site.licence.pageTitle")}
        titleEnd={t("site.licence.pageTitleEnd")}
        lead={t("site.licence.lead")}
        aside={
          <div className="site-licence-side">
            {counter ? (
              <LicenceRing given={counter.given} total={counter.total} />
            ) : null}
            <div className="site-card site-licence-steps">
              <h2 className="site-h3">{t("site.licence.sideTitle")}</h2>
              <ol>
                {steps.map((step, i) => (
                  <li key={step}>
                    <span className="site-licence-step" aria-hidden="true">
                      {i + 1}
                    </span>
                    {t(`site.licence.steps.${step}`)}
                  </li>
                ))}
              </ol>
            </div>
          </div>
        }
      >
        {counter ? (
          <LicenceCount
            counter={counter}
            left={t("site.licence.left", { left: "{left}", total: "{total}" })}
            given={t("site.licence.given", { given: "{given}" })}
            lang={lang}
          />
        ) : null}
      </SiteHero>
      <SiteSection
        id="licence-form"
        title={t("site.licence.formTitle")}
        soft
        narrow
      >
        {keys ? (
          <LicenceForm
            lang={lang}
            siteKey={keys.siteKey}
            labels={{
              fields: Object.fromEntries(
                LICENCE_FIELDS.map((f) => [f, t(`site.licence.fields.${f}`)]),
              ) as Record<(typeof LICENCE_FIELDS)[number], string>,
              types: Object.fromEntries(
                BUSINESS_TYPES.map((b) => [b, t(`site.licence.types.${b}`)]),
              ) as Record<(typeof BUSINESS_TYPES)[number], string>,
              optional: t("site.licence.optional"),
              pagesHint: t("site.licence.pagesHint"),
              privacyBefore: privacyBefore ?? "",
              privacyLink: t("site.licence.privacyLink"),
              privacyAfter: privacyAfter ?? "",
              privacyHref: "/privacy",
              submit: t("site.licence.submit"),
              sending: t("site.licence.sending"),
              doneTitle: t("site.licence.doneTitle"),
              doneText: t("site.licence.doneText"),
              errRequired: t("site.licence.errRequired"),
              errInvalid: t("site.licence.errInvalid"),
              errPrivacy: t("site.licence.errPrivacy"),
            }}
          />
        ) : (
          <p className="site-card">
            <TileIcon name="mail" colored className="size-6" />{" "}
            info@donkeytap.com
          </p>
        )}
      </SiteSection>
    </SiteShell>
  );
}
