import { FaqSpin } from "@/components/site/page-visuals";

import {
  SiteFaq,
  SiteHero,
  SiteSection,
  SiteShell,
} from "@/components/site/shell";
import type { SiteLang } from "@/lib/site/routes";
import { getTranslator } from "@/lib/i18n/translator";

/** Domande frequenti (fase 3): le domande della home e delle altre pagine, per argomento. */
export async function FaqPage({ lang }: { lang: SiteLang }) {
  const t = await getTranslator(lang);
  const home = (
    key: "app" | "languages" | "privacy" | "qr" | "cost" | "more",
  ) => ({
    key,
    q: t(`site.faq.items.${key}.q`),
    a: t(`site.faq.items.${key}.a`),
  });
  const own = (key: "time" | "edit" | "print" | "generator") => ({
    key,
    q: t(`site.faqPage.items.${key}.q`),
    a: t(`site.faqPage.items.${key}.a`),
  });
  const price = (key: "card" | "after") => ({
    key,
    q: t(`site.pricesPage.faq.${key}.q`),
    a: t(`site.pricesPage.faq.${key}.a`),
  });
  const groups = [
    ["general", [home("app"), home("languages"), home("privacy")]],
    ["qr", [home("qr"), own("print"), own("generator")]],
    ["prices", [home("cost"), price("card"), price("after")]],
    ["owners", [own("time"), own("edit"), home("more")]],
  ] as const;
  return (
    <SiteShell lang={lang} page="faq" t={t}>
      <SiteHero
        title={t("site.faqPage.title")}
        lead={t("site.faqPage.lead")}
        aside={
          <FaqSpin
            groups={groups.map(([key]) => t(`site.faqPage.groups.${key}`))}
          />
        }
      />
      {groups.map(([key, items], i) => (
        <SiteSection
          key={key}
          id={`faq-${key}`}
          title={t(`site.faqPage.groups.${key}`)}
          soft={i % 2 === 0}
          narrow
        >
          <SiteFaq items={[...items]} />
        </SiteSection>
      ))}
    </SiteShell>
  );
}
