import {
  SiteCards,
  SiteFaq,
  SiteFinal,
  SiteHero,
  SiteSection,
  SiteShell,
  SiteSteps,
} from "@/components/site/shell";
import { SiteDemoPhone, SiteNameField } from "@/components/site/widgets";
import type { DemoKey } from "@/lib/site/demo-screens";
import type { SiteLang, SitePage } from "@/lib/site/routes";
import { getTranslator, loadMessages } from "@/lib/i18n/translator";

/**
 * Pagine per tipo di attività (fase 3, docs/PIANO-SITO.md): Ristoranti, Case
 * vacanza e, dal 2026-12-25, Comuni, Aziende, Professionisti e Hotel. Stessa
 * struttura, testi in site.{tipo}Page e il telefono con il solo esempio di
 * quel tipo.
 */
const SECTORS = {
  restaurant: {
    page: "restaurantsPage",
    site: "restaurants",
    features: [
      ["menu", "utensils"],
      ["book", "phone"],
      ["reviews", "star"],
      ["wifi", "wifi"],
      ["hours", "clock"],
      ["languages", "globe"],
    ],
    faq: ["prices", "allergens", "tablet"],
  },
  rental: {
    page: "rentalsPage",
    site: "rentals",
    features: [
      ["wifi", "wifi"],
      ["guide", "scroll-text"],
      ["codes", "key-round"],
      ["area", "compass"],
      ["contact", "message-circle"],
      ["showcase", "house"],
    ],
    faq: ["codes", "many", "app"],
  },
  town: {
    page: "townsPage",
    site: "towns",
    features: [
      ["offices", "landmark"],
      ["alerts", "megaphone"],
      ["trash", "recycle"],
      ["events", "calendar-check"],
      ["emergency", "siren"],
      ["tourism", "compass"],
    ],
    faq: ["update", "many", "privacy"],
  },
  business: {
    page: "businessesPage",
    site: "businesses",
    features: [
      ["contacts", "phone"],
      ["quote", "file-text"],
      ["reviews", "star"],
      ["social", "camera"],
      ["hours", "clock"],
      ["places", "map-pin"],
    ],
    faq: ["card", "team", "numbers"],
  },
  person: {
    page: "peoplePage",
    site: "people",
    features: [
      ["contact", "contact"],
      ["social", "camera"],
      ["booking", "calendar-check"],
      ["portfolio", "images"],
      ["save", "user-plus"],
      ["share", "link"],
    ],
    faq: ["linktree", "card", "free"],
  },
  hotel: {
    page: "hotelsPage",
    site: "hotels",
    features: [
      ["wifi", "wifi"],
      ["desk", "contact"],
      ["breakfast", "utensils"],
      ["trips", "compass"],
      ["checkout", "log-out"],
      ["reviews", "star"],
    ],
    faq: ["rooms", "languages", "direct"],
  },
} as const satisfies Record<DemoKey, { page: string; site?: SitePage; features: readonly (readonly [string, string])[]; faq: readonly string[] }>;

const STEPS = ["one", "two", "three"] as const;

export async function SectorPage({ lang, sector }: { lang: SiteLang; sector: keyof typeof SECTORS }) {
  const [t, messages] = await Promise.all([
    getTranslator(lang),
    loadMessages(lang),
  ]);
  const conf = SECTORS[sector];
  // Testi della pagina letti come oggetto: le chiavi cambiano da un tipo all'altro.
  const text = messages.site[conf.page] as unknown as {
    title: string;
    titleEnd: string;
    lead: string;
    featuresTitle: string;
    features: Record<string, { title: string; text: string }>;
    stepsTitle: string;
    steps: Record<string, { title: string; text: string }>;
    faqTitle: string;
    faq: Record<string, { q: string; a: string }>;
  };

  return (
    <SiteShell lang={lang} page={conf.site} t={t}>
      <SiteHero
        title={text.title}
        titleEnd={text.titleEnd}
        lead={text.lead}
        aside={<SiteDemoPhone lang={lang} t={t} messages={messages} only={sector} />}
      >
        <SiteNameField t={t} testId="hero-name" />
        <p className="site-small">{t("site.hero.note")}</p>
      </SiteHero>
      <SiteSection id="features" title={text.featuresTitle} soft>
        <SiteCards
          items={conf.features.map(([key, icon]) => ({
            key,
            icon,
            ...text.features[key],
          }))}
        />
      </SiteSection>
      <SiteSection id="steps" title={text.stepsTitle}>
        <SiteSteps items={STEPS.map((key) => ({ key, ...text.steps[key] }))} />
      </SiteSection>
      <SiteSection id="faq" title={text.faqTitle} soft narrow>
        <SiteFaq items={conf.faq.map((key) => ({ key, ...text.faq[key] }))} />
      </SiteSection>
      <SiteFinal t={t}>
        <SiteNameField t={t} testId="final-name" />
      </SiteFinal>
    </SiteShell>
  );
}
