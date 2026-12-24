import type { Metadata } from "next";
import { Comfortaa, Montserrat } from "next/font/google";
import Link from "next/link";
import type { ReactNode } from "react";

import { TileGradients, TileIcon } from "@/components/phone-screen/tile-icon";
import { publicEnv } from "@/lib/env";
import type { Translator } from "@/lib/i18n/translator";
import { isFinalQrBase } from "@/lib/qr";

import "@/app/site.css";

// Caratteri di donkeylab.es, ospitati da noi (next/font), anche in cirillico per il russo.
const comfortaa = Comfortaa({
  subsets: ["latin", "latin-ext", "cyrillic"],
  weight: ["500", "600", "700"],
  display: "swap",
  variable: "--font-comfortaa",
});
const montserrat = Montserrat({
  subsets: ["latin", "latin-ext", "cyrillic"],
  display: "swap",
  variable: "--font-montserrat",
});

/**
 * Parti comuni delle pagine del sito (fasi 2 e 3, docs/PIANO-SITO.md): menu in
 * alto, piè di pagina Donkey Lab e i blocchi che si ripetono (titolo, schede,
 * domande). L'aspetto definitivo arriva con la fase «Estetica».
 */

/** Pagine del sito nel menu e nel piè di pagina. */
const NAV = [
  ["/ristoranti", "restaurants"],
  ["/case-vacanza", "rentals"],
  ["/prezzi", "prices"],
  ["/generatore-qr", "qr"],
  ["/domande", "faq"],
] as const;

/** Titolo, descrizione e indicizzazione: solo sul dominio definitivo, mai sul sito di prova. */
export function siteMetadata(title: string, description: string): Metadata {
  const index = isFinalQrBase(publicEnv().NEXT_PUBLIC_SITE_URL);
  return { title, description, robots: { index, follow: index } };
}

/** Indirizzo del sito senza https:// (per il campo del nome). */
export function siteHost(): string {
  return publicEnv()
    .NEXT_PUBLIC_SITE_URL.replace(/^https?:\/\//, "")
    .replace(/\/$/, "");
}

function Logo({ className }: { className: string }) {
  // SVG statico del marchio Donkey Lab · Digital Tap: niente next/image.
  // eslint-disable-next-line @next/next/no-img-element
  return (
    <img
      src="/brand/donkeytap.svg"
      alt="DONKEY LAB · Digital Tap"
      width={168}
      height={42}
      className={className}
    />
  );
}

export function SiteShell({
  t,
  children,
}: {
  t: Translator;
  children: ReactNode;
}) {
  return (
    <div
      lang="it"
      className={`site ${comfortaa.variable} ${montserrat.variable}`}
    >
      <TileGradients />
      <header className="site-header">
        <nav aria-label={t("site.nav.label")} className="site-nav">
          <Link
            href="/"
            aria-label={t("site.nav.home")}
            className="site-nav-logo"
          >
            <Logo className="h-9 w-auto" />
          </Link>
          <ul className="site-nav-links">
            {NAV.map(([href, key]) => (
              <li key={href}>
                <Link href={href} className="site-nav-link">
                  {t(`site.nav.${key}`)}
                </Link>
              </li>
            ))}
          </ul>
          <div className="site-nav-actions">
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
              {t("site.nav.start")}
            </Link>
          </div>
          {/* Su telefono le pagine stanno in un menu che si apre senza JavaScript. */}
          <details className="site-nav-more">
            <summary aria-label={t("site.nav.menu")} data-testid="site-menu">
              <span aria-hidden="true">☰</span>
            </summary>
            <ul className="site-nav-drawer">
              {NAV.map(([href, key]) => (
                <li key={href}>
                  <Link href={href}>{t(`site.nav.${key}`)}</Link>
                </li>
              ))}
              <li>
                <Link href="/contatti">{t("site.nav.contact")}</Link>
              </li>
              <li>
                <Link href="/app">{t("site.nav.signIn")}</Link>
              </li>
            </ul>
          </details>
        </nav>
      </header>

      <main>{children}</main>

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
            {NAV.map(([href, key]) => (
              <Link key={href} href={href}>
                {t(`site.nav.${key}`)}
              </Link>
            ))}
            <Link href="/contatti">{t("site.nav.contact")}</Link>
            <Link href="/rubrica">{t("site.footer.guest")}</Link>
          </nav>
          <nav aria-label={t("site.footer.legal")} className="site-footer-col">
            <p className="site-footer-title">{t("site.footer.legal")}</p>
            <Link href="/aviso-legal">{t("site.footer.notice")}</Link>
            <Link href="/privacy">{t("site.footer.privacy")}</Link>
            <Link href="/cookie">{t("site.footer.cookie")}</Link>
            <Link href="/contratto">{t("site.footer.terms")}</Link>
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
  const row = [...words, ...words];
  return (
    <div className="site-marquee" aria-hidden="true">
      <div className="site-marquee-row site-marquee-a">
        {row.map((word, i) => (
          <span key={i}>{word}</span>
        ))}
      </div>
      <div className="site-marquee-row site-marquee-b">
        {[...row].reverse().map((word, i) => (
          <span key={i}>{word}</span>
        ))}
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
