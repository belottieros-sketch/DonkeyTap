import type { Metadata } from "next";
import { Comfortaa, Montserrat } from "next/font/google";
import Link from "next/link";
import type { ReactNode } from "react";

import { TileGradients, TileIcon } from "@/components/phone-screen/tile-icon";
import { LangHint } from "@/components/site/lang-hint";
import { LicencePopup } from "@/components/site/licence-popup";
import { SiteVisit } from "@/components/site/origin";
import { MegaNav, NavLink, type NavGroup, type NavItem } from "@/components/site/mega-nav";
import { getFreeLicences } from "@/lib/site/public-licences";
import { publicEnv } from "@/lib/env";
import { LOCALE_NAMES } from "@/lib/i18n/config";
import { loadMessages, type Translator } from "@/lib/i18n/translator";
import { isFinalQrBase } from "@/lib/qr";
import {
  BASE_LANG,
  SITE_LANGS,
  siteAlternates,
  sitePath,
  type SiteLang,
  type SitePage,
} from "@/lib/site/routes";

import "@/app/site.css";

// Caratteri di donkeylab.es, ospitati da noi (next/font). Si precarica solo il
// latino; cirillico e latino esteso restano nel CSS e si scaricano solo se servono.
const comfortaa = Comfortaa({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  display: "swap",
  variable: "--font-comfortaa",
});
const montserrat = Montserrat({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-montserrat",
});

/**
 * Parti comuni delle pagine del sito (fasi 2–4, docs/PIANO-SITO.md): menu in
 * alto con la lingua, piè di pagina Donkey Lab e i blocchi che si ripetono
 * (titolo, schede, domande). L'aspetto definitivo arriva con la fase «Estetica».
 */

/** Pagine del sito nel piè di pagina. */
const NAV = [
  ["restaurants", "restaurants"],
  ["rentals", "rentals"],
  ["prices", "prices"],
  ["qr", "qr"],
  ["faq", "faq"],
] as const satisfies readonly (readonly [SitePage, string])[];

/**
 * Menu a tendine (decisione di Eros del 2026-12-24, ispirato a Linktree):
 * [gruppo, [voce, pagina, sezione della pagina, icona]]. Solo pagine che esistono.
 */
const MENU = [
  ["product", [
    ["screen", "home", "how", "images"],
    ["qrCode", "home", "why", "link"],
    ["menu", "restaurants", null, "utensils"],
    ["guide", "rentals", null, "key-round"],
    ["stats", "home", "why", "scroll-text"],
  ]],
  ["for", [
    ["restaurants", "restaurants", null, "utensils"],
    ["rentals", "rentals", null, "bed"],
    ["hotels", "hotels", null, "key-round"],
    ["towns", "towns", null, "landmark"],
    ["businesses", "businesses", null, "briefcase"],
    ["people", "people", null, "contact"],
  ]],
  ["resources", [
    ["custom", "custom", null, "file-text"],
    ["qrFree", "qr", null, "link"],
    ["faq", "faq", null, "message-circle"],
    ["contact", "contact", null, "mail"],
  ]],
] as const satisfies readonly (readonly [string, readonly (readonly [string, SitePage, string | null, string])[]])[];

/** Lingua per Open Graph (Facebook, WhatsApp). */
const OG_LOCALE: Record<SiteLang, string> = { en: "en_GB", es: "es_ES", it: "it_IT", de: "de_DE", ru: "ru_RU" };

/**
 * Titolo, descrizione, indirizzo canonico, hreflang con x-default (l'inglese
 * alla radice) e immagine per i link condivisi. Indicizzazione solo sul
 * dominio definitivo, mai sul sito di prova; le note legali (segnaposto) mai.
 */
export function siteMetadata(lang: SiteLang, page: SitePage, title: string, description: string): Metadata {
  const base = publicEnv().NEXT_PUBLIC_SITE_URL;
  const index = isFinalQrBase(base) && page !== "legal";
  const url = sitePath(lang, page);
  const image = { url: `/api/og/${lang}/${page}`, width: 1200, height: 630, alt: title };
  return {
    metadataBase: new URL(base),
    title,
    description,
    robots: { index, follow: index },
    alternates: {
      canonical: url,
      languages: { ...siteAlternates(page), "x-default": sitePath(BASE_LANG, page) },
    },
    openGraph: {
      type: "website",
      siteName: "DonkeyTap",
      title,
      description,
      url,
      locale: OG_LOCALE[lang],
      alternateLocale: SITE_LANGS.filter((other) => other !== lang).map((other) => OG_LOCALE[other]),
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

/** Indirizzo del sito senza https:// (per il campo del nome). */
export function siteHost(): string {
  return publicEnv()
    .NEXT_PUBLIC_SITE_URL.replace(/^https?:\/\//, "")
    .replace(/\/$/, "");
}

function Logo({ className }: { className: string }) {
  // SVG statico del marchio Donkey Lab · Digital Tap: niente next/image.
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src="/brand/donkeytap.svg"
      alt="DONKEY LAB · Digital Tap"
      width={168}
      height={42}
      className={className}
    />
  );
}

/** Collegamenti alla stessa pagina nelle altre lingue (selettore visibile, mai un reindirizzamento). */
function LangLinks({ lang, page }: { lang: SiteLang; page: SitePage }) {
  const links = siteAlternates(page);
  return (
    <>
      {SITE_LANGS.map((other) => (
        <li key={other}>
          <Link
            href={links[other]}
            hrefLang={other}
            lang={other}
            aria-current={other === lang ? "true" : undefined}
            className="site-lang-link"
            data-testid={`site-lang-${other}`}
          >
            {LOCALE_NAMES[other]}
          </Link>
        </li>
      ))}
    </>
  );
}

export async function SiteShell({
  lang,
  page,
  t,
  children,
}: {
  lang: SiteLang;
  page: SitePage;
  t: Translator;
  children: ReactNode;
}) {
  const href = (target: SitePage) => sitePath(lang, target);
  const menu: NavGroup[] = MENU.map(([group, items]) => ({
    key: group,
    label: t(`site.nav.groups.${group}`),
    items: items.map(([key, target, section, icon]) => ({
      key,
      href: section ? `${href(target)}#${section}` : href(target),
      title: t(`site.nav.items.${key}.title`),
      text: t(`site.nav.items.${key}.text`),
      icon,
    })) as NavItem[],
  }));
  // Donkey Lab nel menu principale, fuori dalle tendine (Eros, 2026-12-26): il
  // sito di Donkey Lab in una scheda nuova.
  const topLinks = [
    { key: "prices", href: href("prices"), label: t("site.nav.prices") },
    { key: "donkeylab", href: "https://www.donkeylab.es", label: t("site.nav.items.donkeylab.title"), external: true },
  ];
  // Testi del suggerimento nella lingua suggerita: servono tutte e cinque.
  const [all, licences] = await Promise.all([
    Promise.all(SITE_LANGS.map((other) => loadMessages(other))),
    getFreeLicences(),
  ]);
  const links = siteAlternates(page);
  const hints = Object.fromEntries(
    SITE_LANGS.map((other, i) => [other, { href: links[other], ...all[i]!.site.lang }]),
  ) as unknown as Record<SiteLang, { href: string; hint: string; open: string; close: string }>;
  return (
    <div
      lang={lang}
      className={`site ${comfortaa.variable} ${montserrat.variable}`}
    >
      <TileGradients />
      <SiteVisit page={page} lang={lang} />
      <LangHint lang={lang} hints={hints} />
      <header className="site-header">
        <nav aria-label={t("site.nav.label")} className="site-nav">
          <Link
            href={href("home")}
            aria-label={t("site.nav.home")}
            className="site-nav-logo"
          >
            <Logo className="site-logo" />
          </Link>
          <MegaNav groups={menu} links={topLinks} />
          <div className="site-nav-actions">
            <details className="site-lang" data-testid="site-lang">
              {/* Il nome letto contiene la sigla visibile (WCAG 2.5.3): «Lingua EN». */}
              <summary>
                <TileIcon name="globe" className="size-4" />
                <span className="sr-only">{t("site.nav.language")} </span>
                <span>{lang.toUpperCase()}</span>
              </summary>
              <ul className="site-lang-menu">
                <LangLinks lang={lang} page={page} />
              </ul>
            </details>
            <Link
              href="/app"
              className="site-nav-link site-nav-signin"
              data-testid="site-sign-in"
            >
              {t("site.nav.signIn")}
            </Link>
            <Link
              href="/crea"
              className="site-button site-button-small"
              data-testid="site-nav-start"
            >
              {/* Su telefono la versione corta: in russo e tedesco quella lunga va a capo. */}
              <span className="site-nav-start-long">{t("site.nav.start")}</span>
              <span className="site-nav-start-short" aria-hidden="true">
                {t("site.nav.startShort")}
              </span>
            </Link>
          </div>
          {/* Su telefono le pagine stanno in un menu che si apre senza JavaScript. */}
          <details className="site-nav-more">
            <summary aria-label={t("site.nav.menu")} data-testid="site-menu">
              <span aria-hidden="true">☰</span>
            </summary>
            <ul className="site-nav-drawer">
              {menu.map((group) => (
                <li key={group.key} className="site-nav-drawer-group">
                  <details>
                    <summary data-testid={`site-drawer-${group.key}`}>{group.label}</summary>
                    <ul>
                      {group.items.map((item) => (
                        <li key={item.key}>
                          <NavLink item={item}>
                            <span className="site-mega-title">
                              {item.title}
                              {item.external ? <span aria-hidden="true"> ↗</span> : null}
                            </span>
                            <span className="site-mega-text">{item.text}</span>
                          </NavLink>
                        </li>
                      ))}
                    </ul>
                  </details>
                </li>
              ))}
              <li>
                <Link href={href("prices")}>{t("site.nav.prices")}</Link>
              </li>
              <li>
                <a href="https://www.donkeylab.es" target="_blank" rel="noopener" data-testid="site-drawer-donkeylab">
                  {t("site.nav.items.donkeylab.title")}
                  <span aria-hidden="true"> ↗</span>
                </a>
              </li>
              <li>
                <Link href="/app">{t("site.nav.signIn")}</Link>
              </li>
              <li className="site-nav-drawer-langs">
                <ul aria-label={t("site.nav.language")}>
                  <LangLinks lang={lang} page={page} />
                </ul>
              </li>
            </ul>
          </details>
        </nav>
      </header>

      <main>{children}</main>

      {/* Licenze gratuite: finestra all'apertura, mai sulla pagina del modulo e mai senza numeri veri. */}
      {page !== "licence" && licences ? (
        <LicencePopup
          counter={licences}
          href={href("licence")}
          lang={lang}
          labels={{
            eyebrow: t("site.licence.eyebrow"),
            title: t("site.licence.title", { total: new Intl.NumberFormat(lang).format(licences.total) }),
            text: t("site.licence.text", { total: new Intl.NumberFormat(lang).format(licences.total) }),
            left: t("site.licence.left", { left: "{left}", total: "{total}" }),
            given: t("site.licence.given", { given: "{given}" }),
            cta: t("site.licence.cta"),
            close: t("site.licence.close"),
            later: t("site.licence.later"),
          }}
        />
      ) : null}

      <footer className="site-footer site-band">
        <div className="site-wrap site-footer-grid">
          <div className="flex flex-col gap-2">
            <Logo className="h-9 w-auto self-start" />
            <p className="site-small">
              {t("site.footer.by")}{" "}
              <a
                href="https://www.donkeylab.es"
                className="underline underline-offset-4"
                data-testid="site-donkeylab"
              >
                Donkey Lab
              </a>
            </p>
            <p className="site-small">
              {t("site.footer.contact")}:{" "}
              <a
                href="mailto:info@donkeytap.com"
                className="underline underline-offset-4"
              >
                info@donkeytap.com
              </a>
            </p>
            <p className="site-small" data-testid="site-company">
              {t("site.footer.company")}
            </p>
          </div>
          <nav aria-label={t("site.footer.pages")} className="site-footer-col">
            <p className="site-footer-title">{t("site.footer.pages")}</p>
            {NAV.map(([target, key]) => (
              <Link key={target} href={href(target)}>
                {t(`site.nav.${key}`)}
              </Link>
            ))}
            <Link href={href("contact")}>{t("site.nav.contact")}</Link>
            <Link href="/rubrica">{t("site.footer.guest")}</Link>
          </nav>
          <nav aria-label={t("site.footer.legal")} className="site-footer-col">
            <p className="site-footer-title">{t("site.footer.legal")}</p>
            <Link href={href("legal")}>{t("site.footer.notice")}</Link>
            <Link href="/privacy">{t("site.footer.privacy")}</Link>
            <Link href="/cookie">{t("site.footer.cookie")}</Link>
            <Link href="/contratto">{t("site.footer.terms")}</Link>
          </nav>
          <nav aria-label={t("site.nav.language")} className="site-footer-col">
            <p className="site-footer-title">{t("site.nav.language")}</p>
            <ul className="site-footer-langs">
              <LangLinks lang={lang} page={page} />
            </ul>
          </nav>
        </div>
      </footer>
    </div>
  );
}

/** Apertura di una pagina: titolo su due righe (la seconda in corsivo), testo e altro. */
export function SiteHero({
  eyebrow,
  title,
  titleEnd,
  lead,
  children,
  aside,
}: {
  eyebrow?: string;
  title: string;
  titleEnd?: string;
  lead: string;
  children?: ReactNode;
  aside?: ReactNode;
}) {
  return (
    <section className="site-hero site-band" aria-labelledby="site-title">
      <div
        className={`site-wrap ${aside ? "site-hero-grid" : "site-narrow site-narrow-left"}`}
      >
        <div className="site-hero-text">
          {eyebrow ? <p className="site-eyebrow">{eyebrow}</p> : null}
          <h1 id="site-title" className="site-title" data-testid="page-title">
            {title} {titleEnd ? <em>{titleEnd}</em> : null}
          </h1>
          <p className="site-lead">{lead}</p>
          {children}
        </div>
        {aside ? <div className="site-hero-demo">{aside}</div> : null}
      </div>
    </section>
  );
}

/** Sezione con titolo. */
export function SiteSection({
  id,
  eyebrow,
  title,
  titleEnd,
  soft,
  right,
  narrow,
  children,
}: {
  id: string;
  eyebrow?: string;
  title: string;
  titleEnd?: string;
  soft?: boolean;
  /** Alone verde a destra invece che a sinistra. */
  right?: boolean;
  narrow?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={`site-band${soft ? " site-band-soft" : ""}${right ? " site-band-right" : ""}`}
      aria-labelledby={`${id}-title`}
    >
      <div className={`site-wrap${narrow ? " site-narrow" : ""}`}>
        {eyebrow ? <p className="site-eyebrow">{eyebrow}</p> : null}
        <h2 id={`${id}-title`} className="site-h2">
          {title} {titleEnd ? <em>{titleEnd}</em> : null}
        </h2>
        {children}
      </div>
    </section>
  );
}

/** Griglia di schede con icona, titolo e testo. */
export function SiteCards({
  items,
  three,
  five,
}: {
  items: { key: string; icon: string; title: string; text: string }[];
  three?: boolean;
  five?: boolean;
}) {
  return (
    <ul className={`site-grid${three ? " site-grid-3" : ""}${five ? " site-grid-5" : ""}`}>
      {items.map((item) => (
        <li key={item.key} className="site-card">
          <span className="site-card-icon" aria-hidden="true">
            <TileIcon name={item.icon} className="size-6" />
          </span>
          <h3 className="site-h3">{item.title}</h3>
          <p>{item.text}</p>
        </li>
      ))}
    </ul>
  );
}

/** Passi numerati. */
export function SiteSteps({
  items,
}: {
  items: { key: string; title: string; text: string }[];
}) {
  return (
    <ol className="site-steps">
      {items.map((item, i) => (
        // Il numero grande e tenue è decorativo: sta in un ::before (data-step).
        <li key={item.key} className="site-card site-step" data-step={String(i + 1).padStart(2, "0")}>
          <h3 className="site-h3">{item.title}</h3>
          <p>{item.text}</p>
        </li>
      ))}
    </ol>
  );
}

/** Domande che si aprono (details/summary: funzionano anche senza JavaScript). */
export function SiteFaq({
  items,
}: {
  items: { key: string; q: string; a: string }[];
}) {
  return (
    <div className="site-faq">
      {items.map((item) => (
        <details key={item.key} className="site-faq-item">
          <summary>{item.q}</summary>
          <p>{item.a}</p>
        </details>
      ))}
    </div>
  );
}

/** Fascia inclinata con le parole che scorrono (decorativa: le stesse parole sono nella pagina). */
export function SiteMarquee({ words }: { words: string[] }) {
  // Due metà identiche, ognuna più larga di qualsiasi schermo (anche 2560 px):
  // lo scorrimento di -50% riparte senza salti e la striscia non resta mai
  // vuota sul bordo (difetto segnalato da Eros il 2026-12-26).
  const half = [...words, ...words, ...words];
  const row = [...half, ...half];
  return (
    <div className="site-marquee" aria-hidden="true">
      {/* La fascia inclinata sta ferma e larga quanto lo schermo; dentro
          scorre solo la riga di parole. */}
      <div className="site-marquee-band site-marquee-a">
        <div className="site-marquee-row">
          {row.map((word, i) => (
            <span key={i}>{word}</span>
          ))}
        </div>
      </div>
      <div className="site-marquee-band site-marquee-b">
        <div className="site-marquee-row">
          {[...row].reverse().map((word, i) => (
            <span key={i}>{word}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

/** Segnaposto di un filmato (Higgsfield, fase «Estetica»). */
export function SiteVideo({
  title,
  caption,
  testId,
}: {
  title: string;
  caption: string;
  testId: string;
}) {
  return (
    <figure className="site-video site-video-wide" data-testid={testId}>
      <span className="site-video-play" aria-hidden="true">
        ▶
      </span>
      <figcaption>
        <strong>{title}</strong>
        <span>{caption}</span>
      </figcaption>
    </figure>
  );
}

/** Invito finale con il campo del nome (lo passa la pagina). */
export function SiteFinal({
  t,
  children,
}: {
  t: Translator;
  children: ReactNode;
}) {
  // Il pannello verde ha il suo margine: la banda resta bianca.
  return (
    <section className="site-band site-final" aria-labelledby="final-title">
      <div className="site-wrap site-narrow">
        <h2 id="final-title" className="site-h2">
          {t("site.final.title")}
        </h2>
        <p className="site-lead">{t("site.final.lead")}</p>
        {children}
      </div>
    </section>
  );
}

export { TileIcon };
