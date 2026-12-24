import Link from "next/link";

import { DemoPhone } from "@/components/site/demo-phone";
import { NameField } from "@/components/site/name-field";
import { siteHost } from "@/components/site/shell";
import { publicEnv } from "@/lib/env";
import type { Messages, Translator } from "@/lib/i18n/translator";
import type { DemoKey } from "@/lib/site/demo-screens";
import type { SiteLang } from "@/lib/site/routes";

/** Campo «donkeytap.com/nome» con i testi e le chiavi pubbliche già pronti. */
export function SiteNameField({
  t,
  testId,
}: {
  t: Translator;
  testId: string;
}) {
  const env = publicEnv();
  return (
    <NameField
      site={siteHost()}
      supabase={{
        url: env.NEXT_PUBLIC_SUPABASE_URL,
        key: env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      }}
      testId={testId}
      labels={{
        field: t("site.name.field"),
        placeholder: t("site.name.placeholder"),
        submit: t("site.name.submit"),
        free: t("site.name.free"),
        taken: t("site.name.taken"),
        invalid: t("site.name.invalid"),
        checking: t("site.name.checking"),
      }}
    />
  );
}

/** Telefono interattivo: tutti gli esempi, o uno solo (pagine per tipo). */
export function SiteDemoPhone({
  lang,
  t,
  messages,
  only,
}: {
  lang: SiteLang;
  t: Translator;
  messages: Messages;
  only?: DemoKey;
}) {
  return (
    <DemoPhone
      only={only}
      locale={lang}
      messages={{
        screen: messages.screen,
        wifi: messages.wifi,
        owner: messages.owner,
        report: messages.report,
        status: messages.status,
      }}
      labels={{
        choose: t("site.demo.choose"),
        tabs: {
          restaurant: t("site.demo.tabs.restaurant"),
          rental: t("site.demo.tabs.rental"),
          town: t("site.demo.tabs.town"),
          person: t("site.demo.tabs.person"),
          business: t("site.demo.tabs.business"),
        },
        hint: t("site.demo.hint"),
        fake: t("site.demo.fake"),
        video: t.raw("site.demo.video") as string,
        videoSoon: t("site.demo.videoSoon"),
      }}
    />
  );
}

const PLAN_ITEMS = ["one", "two", "three", "four"] as const;

/** I due piani (home e Prezzi): nessuna cifra finché i prezzi non sono decisi. */
export function SitePlans({ t }: { t: Translator }) {
  return (
    <div className="site-plans">
      {(["base", "pro"] as const).map((plan) => (
        <article
          key={plan}
          className="site-card site-plan"
          data-plan={plan}
          data-testid={`plan-${plan}`}
        >
          <h3 className="site-h3">{t(`site.prices.${plan}.name`)}</h3>
          <p className="site-plan-price">{t(`site.prices.${plan}.price`)}</p>
          <p className="site-small">{t(`site.prices.${plan}.note`)}</p>
          <ul className="site-plan-list">
            {PLAN_ITEMS.map((item) => (
              <li key={item}>{t(`site.prices.${plan}.items.${item}`)}</li>
            ))}
          </ul>
          {plan === "base" ? (
            <Link href="/crea" className="site-button" data-testid="plan-start">
              {t("site.prices.cta")}
            </Link>
          ) : null}
        </article>
      ))}
    </div>
  );
}
