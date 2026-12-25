
import {
  SiteFaq,
  SiteFinal,
  SiteHero,
  SiteMarquee,
  SiteSection,
  SiteShell,
  SiteVideo,
} from "@/components/site/shell";
import {
  SiteDemoPhone,
  SiteNameField,
  SitePlans,
  SitePlanSwitch,
} from "@/components/site/widgets";
import { SiteLive } from "@/components/site/live-scenes";
import { SitePhotoCards, SiteVisualSteps, SiteWhyVisual } from "@/components/site/visuals";
import type { SiteLang } from "@/lib/site/routes";
import { getTranslator, loadMessages } from "@/lib/i18n/translator";

/**
 * Home del sito (fase 2 di docs/PIANO-SITO.md): impaginazione alla Tapni,
 * partenza immediata alla Linktree, identità Donkey Lab (verde #1FA198),
 * nelle 5 lingue (fase 4). Nessun dato dinamico: la pagina si genera in anticipo ed è leggibile anche
 * senza JavaScript (il telefono interattivo si disegna nel browser).
 */
const STEPS = ["one", "two", "three"] as const;
const AUDIENCES = [
  { key: "restaurant", page: "restaurants", photo: "pasta-marmo", icons: ["utensils", "phone", "whatsapp.svg", "clock", "google-maps.png", "instagram.webp"] },
  { key: "rental", page: "rentals", photo: "mare-scogli", icons: ["wifi", "house", "compass", "whatsapp.svg", "airbnb.svg", "google-maps.png"] },
  { key: "town", page: "towns", photo: "citta-viale", icons: ["landmark", "clock", "megaphone", "siren", "recycle", "pharmacy"] },
  { key: "person", page: "people", photo: "montagne-alba", icons: ["contact", "whatsapp.svg", "mail", "linkedin.png", "instagram.webp", "globe"] },
  { key: "business", page: "businesses", photo: "citta-acqua", icons: ["phone", "whatsapp.svg", "clock", "google-maps.png", "linkedin.png", "star"] },
] as const;
const WHY = ["noApp", "sameQr", "update"] as const;
const FAQ = ["app", "qr", "cost", "languages", "more", "privacy"] as const;

export async function HomePage({ lang }: { lang: SiteLang }) {
  const [t, messages] = await Promise.all([
    getTranslator(lang),
    loadMessages(lang),
  ]);

  return (
    <SiteShell lang={lang} page="home" t={t}>
      <SiteHero
        eyebrow={t("site.heroEyebrow")}
        title={t("site.hero.title")}
        titleEnd={t("site.hero.titleEnd")}
        lead={t("site.hero.lead")}
        aside={
          <>
            <p className="site-eyebrow">{t("site.sections.demo.eyebrow")}</p>
            <h2 id="demo-title" className="sr-only">
              {t("site.demo.title")}
            </h2>
            <p className="site-small">{t("site.demo.lead")}</p>
            <SiteDemoPhone lang={lang} t={t} messages={messages} />
          </>
        }
      >
        <SiteNameField t={t} testId="hero-name" />
        <p className="site-small">{t("site.hero.note")}</p>
      </SiteHero>

      <SiteMarquee words={t("site.marquee").split(" · ")} />

      <SiteSection
        id="how"
        eyebrow={t("site.sections.how.eyebrow")}
        title={t("site.sections.how.title")}
        titleEnd={t("site.sections.how.titleEnd")}
      >
        <SiteVisualSteps
          name={t("site.visual.name")}
          items={STEPS.map((key) => ({
            key,
            title: t(`site.how.steps.${key}.title`),
            text: t(`site.how.steps.${key}.text`),
          }))}
        />
        <SiteVideo
          title={t("site.make.title")}
          caption={t("site.make.caption")}
          testId="make-video"
        />
      </SiteSection>

      <SiteSection
        id="live"
        eyebrow={t("site.sections.live.eyebrow")}
        title={t("site.sections.live.title")}
        titleEnd={t("site.sections.live.titleEnd")}
      >
        <SiteLive
          items={(["qr", "menu", "save", "wifi"] as const).map((key) => ({
            key,
            title: t(`site.live.items.${key}.title`),
            text: t(`site.live.items.${key}.text`),
          }))}
          labels={{
            copied: t("site.live.labels.copied"),
            menu: t("site.live.labels.menu"),
            offer: t("site.live.labels.offer"),
            gluten: t("site.live.labels.gluten"),
            save: t("site.live.labels.save"),
            saved: t("site.live.labels.saved"),
          }}
        />
      </SiteSection>

      <SiteSection
        id="for"
        eyebrow={t("site.sections.for.eyebrow")}
        title={t("site.sections.for.title")}
        titleEnd={t("site.sections.for.titleEnd")}
        soft
      >
        <SitePhotoCards
          lang={lang}
          items={AUDIENCES.map((a) => ({
            ...a,
            icons: [...a.icons],
            title: t(`site.for.items.${a.key}.title`),
            text: t(`site.for.items.${a.key}.text`),
          }))}
        />
      </SiteSection>

      <SiteSection
        id="why"
        eyebrow={t("site.sections.why.eyebrow")}
        title={t("site.sections.why.title")}
        titleEnd={t("site.sections.why.titleEnd")}
      >
        <SiteWhyVisual
          labels={{ open: t("site.visual.open"), closed: t("site.visual.closed") }}
          items={WHY.map((key) => ({
            key,
            title: t(`site.why.items.${key}.title`),
            text: t(`site.why.items.${key}.text`),
          }))}
        />
      </SiteSection>

      <SiteSection
        id="prices"
        eyebrow={t("site.sections.prices.eyebrow")}
        title={t("site.sections.prices.title")}
        titleEnd={t("site.sections.prices.titleEnd")}
        soft
        right
      >
        <SitePlans t={t} lang={lang} />
        <SitePlanSwitch t={t} />
      </SiteSection>

      <SiteSection
        id="faq"
        eyebrow={t("site.sections.faq.eyebrow")}
        title={t("site.sections.faq.title")}
        titleEnd={t("site.sections.faq.titleEnd")}
        narrow
      >
        <SiteFaq
          items={FAQ.map((key) => ({
            key,
            q: t(`site.faq.items.${key}.q`),
            a: t(`site.faq.items.${key}.a`),
          }))}
        />
      </SiteSection>

      <SiteFinal t={t}>
        <SiteNameField t={t} testId="final-name" />
      </SiteFinal>
    </SiteShell>
  );
}
