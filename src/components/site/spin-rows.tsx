import Link from "next/link";
import type { ReactNode } from "react";

import { TileOrBrand } from "@/components/site/visuals";
import { sitePath, type SiteLang, type SitePage } from "@/lib/site/routes";

/*
 * «Per chi è» a righe sfalsate (richiesta di Eros del 2026-12-25): da un lato
 * perché e come usarla, dall'altro un telefono disegnato che gira da solo,
 * avanti e indietro, con i riquadri delle funzioni che escono in 3D. La riga
 * dopo è al contrario. Telefono e riquadri sono decorativi (aria-hidden): il
 * testo vero è accanto. Con «meno movimento» il telefono resta fermo, girato.
 */

export type SpinKey = "links" | "menu" | "rental" | "stats";

export type SpinLabels = {
  name: string;
  dish: string;
  gluten: string;
  fish: string;
  noGluten: string;
  copy: string;
  keybox: string;
  checkout: string;
  saved: string;
  scans: string;
  top: string;
};

type Row = { key: SpinKey; page: SitePage; eyebrow: string; title: string; text: string; points?: string[]; cta: string };

const PHONES: Record<SpinKey, { photo: string; icons: string[] }> = {
  links: {
    photo: "montagne-alba",
    icons: ["instagram.webp", "tiktok.svg", "youtube.svg", "whatsapp.svg", "spotify.svg", "globe", "mail", "linkedin.png", "calendar-check", "camera", "star", "link"],
  },
  menu: {
    photo: "pasta-marmo",
    icons: ["utensils", "phone", "whatsapp.svg", "clock", "google-maps.png", "instagram.webp", "tripadvisor.svg", "thefork.png", "wifi", "star", "shopping-bag", "images"],
  },
  rental: {
    photo: "mare-scogli",
    icons: ["wifi", "key-round", "house", "compass", "whatsapp.svg", "airbnb.svg", "google-maps.png", "clock", "washing-machine", "sun", "map-pin", "phone"],
  },
  stats: {
    photo: "citta-acqua",
    icons: ["phone", "whatsapp.svg", "clock", "google-maps.png", "linkedin.png", "star", "mail", "globe", "briefcase", "contact", "file-text", "user-plus"],
  },
};

/** Un riquadro che esce dal telefono: `at` è la posizione, `z` quanto sporge. */
export function Pop({ at, z, delay, children }: { at: string; z: number; delay: number; children: ReactNode }) {
  return (
    <span className={`site-spin-pop site-spin-at-${at}`} style={{ transform: `translateZ(${z}px)` }}>
      <span className="site-spin-w" style={{ animationDelay: `${delay}ms` }}>
        {children}
      </span>
    </span>
  );
}

export function Widgets({ kind, l }: { kind: SpinKey; l: SpinLabels }) {
  if (kind === "links") {
    return (
      <>
        <Pop at="tl" z={90} delay={0}>
          <span className="site-spin-brand"><TileOrBrand name="instagram.webp" /></span>
          <span className="site-spin-lines"><b>Instagram</b><small>@{l.name}</small></span>
        </Pop>
        <Pop at="r" z={120} delay={600}>
          <span className="site-spin-video" aria-hidden="true"><i /></span>
          <span className="site-spin-lines"><b>YouTube</b></span>
        </Pop>
        <Pop at="bl" z={70} delay={1200}>
          <span className="site-spin-brand"><TileOrBrand name="tiktok.svg" /></span>
          <span className="site-spin-brand"><TileOrBrand name="whatsapp.svg" /></span>
          <span className="site-spin-brand"><TileOrBrand name="spotify.svg" /></span>
        </Pop>
        <Pop at="b" z={140} delay={1800}>
          <span className="site-spin-url">donkeytap.com/<b>{l.name}</b></span>
        </Pop>
      </>
    );
  }
  if (kind === "menu") {
    return (
      <>
        <Pop at="tl" z={110} delay={0}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="site-spin-thumb" src="/sfondi/pasta-marmo.webp" alt="" loading="lazy" decoding="async" />
          <span className="site-spin-lines">
            <b>{l.dish}</b>
            <small>
              <em className="site-spin-chip site-spin-chip-amber">{l.gluten}</em>
              <em className="site-spin-chip site-spin-chip-blue">{l.fish}</em>
            </small>
          </span>
          <span className="site-spin-price">14 €</span>
        </Pop>
        <Pop at="r" z={80} delay={700}>
          <span className="site-spin-langs">
            {["IT", "EN", "ES", "DE", "RU"].map((code, i) => (
              <em key={code} style={{ animationDelay: `${i * 1.2}s` }}>
                {code}
              </em>
            ))}
          </span>
        </Pop>
        <Pop at="bl" z={130} delay={1400}>
          <span className="site-spin-toggle" aria-hidden="true"><i /></span>
          <span className="site-spin-lines"><b>{l.noGluten}</b></span>
        </Pop>
      </>
    );
  }
  if (kind === "rental") {
    return (
      <>
        <Pop at="tl" z={120} delay={0}>
          <span className="site-spin-brand"><TileOrBrand name="wifi" iconClass="size-5" /></span>
          <span className="site-spin-lines">
            <b>Casa Mare</b>
            <small className="site-spin-btn">{l.copy}</small>
          </span>
        </Pop>
        <Pop at="r" z={90} delay={700}>
          <span className="site-spin-brand"><TileOrBrand name="key-round" iconClass="size-5" /></span>
          <span className="site-spin-lines">
            <b>{l.keybox}</b>
            <small className="site-spin-dots">PIN • • • •</small>
          </span>
        </Pop>
        <Pop at="bl" z={140} delay={1400}>
          <span className="site-spin-brand"><TileOrBrand name="clock" iconClass="size-5" /></span>
          <span className="site-spin-lines"><b>{l.checkout}</b></span>
        </Pop>
      </>
    );
  }
  return (
    <>
      <Pop at="tl" z={120} delay={0}>
        <span className="site-spin-avatar">DT</span>
        <span className="site-spin-lines">
          <b>Donkey Bistrot</b>
          <small className="site-spin-ok">✓ {l.saved}</small>
        </span>
      </Pop>
      <Pop at="r" z={90} delay={700}>
        <span className="site-spin-lines site-spin-chart">
          <b>{l.scans}</b>
          <span className="site-spin-bars" aria-hidden="true">
            {[38, 52, 45, 66, 58, 80, 96].map((h, i) => (
              <i key={i} style={{ height: `${h}%`, animationDelay: `${i * 90}ms` }} />
            ))}
          </span>
        </span>
      </Pop>
      <Pop at="bl" z={140} delay={1400}>
        <span className="site-spin-brand"><TileOrBrand name="utensils" iconClass="size-5" /></span>
        <span className="site-spin-lines"><b>{l.top}</b></span>
      </Pop>
    </>
  );
}

/** Telefono disegnato che gira, con la foto di sfondo, le icone e i riquadri `children`. */
export function SpinStage({ photo, icons, children }: { photo: string; icons: string[]; children: ReactNode }) {
  return (
    <span className="site-spin-stage" aria-hidden="true">
      <span className="site-spin-rig">
        <span className="site-spin-phone" style={{ backgroundImage: `url(/sfondi/${photo}.webp)` }}>
          <span className="site-spin-card">
            <span className="site-spin-logo" />
            <span className="site-spin-bars-text"><i /><i /></span>
          </span>
          <span className="site-spin-grid">
            {icons.map((name, i) => (
              <TileOrBrand key={`${name}-${i}`} name={name} />
            ))}
          </span>
          <span className="site-spin-dock">
            <TileOrBrand name="phone" />
            <TileOrBrand name="whatsapp.svg" />
            <TileOrBrand name="user-plus" />
            <TileOrBrand name="share-2" />
          </span>
        </span>
        {children}
      </span>
    </span>
  );
}

export type ZigzagRow = {
  key: string;
  eyebrow?: string;
  title: string;
  text: string;
  points?: string[];
  cta?: { href: string; label: string };
  visual: ReactNode;
};

/** Righe sfalsate: testo da un lato, `visual` dall'altro, la riga dopo al contrario. */
export function SiteZigzag({ rows, testId = "site-spin", children }: { rows: ZigzagRow[]; testId?: string; children?: ReactNode }) {
  return (
    <div className="site-spin" data-testid={testId}>
      {rows.map((row) => (
        <article key={row.key} className="site-spin-row" data-spin={row.key}>
          <div className="site-spin-text">
            {row.eyebrow ? <p className="site-eyebrow">{row.eyebrow}</p> : null}
            <h3 className="site-spin-title">{row.title}</h3>
            <p>{row.text}</p>
            {row.points?.length ? (
              <ul className="site-spin-points">
                {row.points.map((point) => (
                  <li key={point}>{point}</li>
                ))}
              </ul>
            ) : null}
            {row.cta ? (
              <Link href={row.cta.href} className="site-spin-cta">
                {row.cta.label}
                <span aria-hidden="true">↗</span>
              </Link>
            ) : null}
          </div>
          <div className="site-spin-visual">{row.visual}</div>
        </article>
      ))}
      {children}
    </div>
  );
}

export function SiteSpinRows({
  lang,
  rows,
  labels,
  more,
}: {
  lang: SiteLang;
  rows: Row[];
  labels: SpinLabels;
  more: { label: string; links: { page: SitePage; title: string }[] };
}) {
  return (
    <SiteZigzag
      rows={rows.map((row) => ({
        key: row.key,
        eyebrow: row.eyebrow,
        title: row.title,
        text: row.text,
        points: row.points,
        cta: { href: sitePath(lang, row.page), label: row.cta },
        visual: (
          <SpinStage {...PHONES[row.key]}>
            <Widgets kind={row.key} l={labels} />
          </SpinStage>
        ),
      }))}
    >
      <nav className="site-spin-more" aria-label={more.label}>
        <span>{more.label}</span>
        {more.links.map((link) => (
          <Link key={link.page} href={sitePath(lang, link.page)}>
            {link.title}
          </Link>
        ))}
      </nav>
    </SiteZigzag>
  );
}
