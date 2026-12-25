
import { DemoPhone } from "@/components/site/demo-phone";
import { NameField } from "@/components/site/name-field";
import { siteHost } from "@/components/site/shell";
import type { Messages, Translator } from "@/lib/i18n/translator";
import { DEMO_SCREENS, type DemoKey } from "@/lib/site/demo-screens";
import { KNOWN_PLANS, type KnownPlan } from "@/lib/site/plans";
import { getPublicPlans } from "@/lib/site/public-plans";
import { sitePath, type SiteLang } from "@/lib/site/routes";
import { PlanCards, type PlanText } from "@/components/site/plans";
import { PlanSwitch, type PlanSwitchText } from "@/components/site/plan-switch";

/** Campo «donkeytap.com/nome» con i testi e le chiavi pubbliche già pronti. */
export function SiteNameField({
  t,
  testId,
}: {
  t: Translator;
  testId: string;
}) {
  return (
    <NameField
      site={siteHost()}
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
  // Lo sfondo del primo esempio è spesso l'elemento più grande della pagina:
  // il server lo mette subito nel telefono, senza aspettare la schermata.
  const background = DEMO_SCREENS[only ?? "restaurant"].profile.background;
  return (
    <DemoPhone
      only={only}
      poster={background?.image}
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
          hotel: t("site.demo.tabs.hotel"),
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

const ITEM_KEYS = ["one", "two", "three", "four", "five"] as const;
/** Quanti punti mostrare per piano (i testi sono in `site.prices.{piano}.items`). */
const PLAN_ITEMS: Record<KnownPlan, number> = { free: 5, pro: 4, business: 4, enterprise: 4 };
/** Piano incluso nel successivo («Tutto il Pro, più:»). */
const PLAN_BASE: Partial<Record<KnownPlan, KnownPlan>> = { pro: "free", business: "pro", enterprise: "business" };

/** I quattro piani (home e Prezzi), con i prezzi dal database. */
export async function SitePlans({ t, lang }: { t: Translator; lang: SiteLang }) {
  const plans = await getPublicPlans();
  const contact = sitePath(lang, "contact");
  const texts = Object.fromEntries(
    KNOWN_PLANS.map((key) => {
      const base = PLAN_BASE[key];
      const fixed = key === "free" || key === "enterprise";
      return [
        key,
        {
          name: t(`site.prices.${key}.name`),
          price: fixed ? t(`site.prices.${key}.price`) : undefined,
          note: t(`site.prices.${key}.note`),
          intro: base ? t("site.prices.includes", { plan: t(`site.prices.${base}.name`) }) : undefined,
          items: ITEM_KEYS.slice(0, PLAN_ITEMS[key]).map((item) => t(`site.prices.${key}.items.${item}` as "site.prices.free.items.one")),
          cta:
            key === "free"
              ? { label: t("site.prices.cta"), href: "/crea" }
              : { label: t(key === "enterprise" ? "site.prices.contact" : "site.prices.ask"), href: contact },
        } satisfies PlanText,
      ];
    }),
  ) as Record<KnownPlan, PlanText>;
  return (
    <PlanCards
      plans={plans}
      texts={texts}
      lang={lang}
      labels={{
        billing: t("site.prices.billing.label"),
        yearly: t("site.prices.billing.yearly"),
        monthly: t("site.prices.billing.monthly"),
        save: t.raw("site.prices.billing.save") as string,
        currency: t("site.prices.currency"),
        perMonth: t("site.prices.perMonth"),
        billedYearly: t("site.prices.billedYearly"),
        billedMonthly: t("site.prices.billedMonthly"),
        vat: t("site.prices.vat"),
        vatNote: t("site.prices.vatNote"),
        noPrice: t("site.prices.noPrice"),
      }}
    />
  );
}

/** Interruttore Free/Pro/Business con il telefono disegnato (home, fase Estetica). */
export function SitePlanSwitch({ t }: { t: Translator }) {
  const texts = Object.fromEntries(
    (["free", "pro", "business"] as const).map((key) => [
      key,
      {
        name: t(`site.prices.${key}.name`),
        note: t(`site.prices.${key}.note`),
        items: ITEM_KEYS.slice(0, PLAN_ITEMS[key]).map((item) => t(`site.prices.${key}.items.${item}` as "site.prices.free.items.one")),
      },
    ]),
  ) as PlanSwitchText;
  return <PlanSwitch label={t("site.prices.compare")} texts={texts} />;
}
