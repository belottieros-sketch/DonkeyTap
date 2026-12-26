import Link from "next/link";

import { TileIcon } from "@/components/phone-screen/tile-icon";
import { QrArt } from "@/components/site/live-scenes";
import { sitePath, type SiteLang, type SitePage } from "@/lib/site/routes";

/*
 * Parti visive della home (richiesta di Eros del 2026-12-25: «molto più
 * visivo, molto meno da leggere», come digitalbusinesscard.com). Foto della
 * raccolta DonkeyTap (Freepik di Eros, public/sfondi), telefoni disegnati con
 * le icone vere e scene in CSS ferme con «meno movimento». Il testo vero resta
 * sotto ogni immagine: le immagini sono decorative (aria-hidden).
 */

type Audience = { key: string; page: SitePage; photo: string; icons: string[]; title: string; text: string };

// Fondo e misura dei loghi come in link_services (migrazioni t15 e t4).
const BRANDS: Record<string, { bg: string; scale: number }> = {
  "whatsapp.svg": { bg: "#25d366", scale: 0.64 },
  "instagram.webp": { bg: "#d6249f", scale: 1 },
  "google-maps.png": { bg: "rgb(255 255 255 / 0.92)", scale: 0.66 },
  "tripadvisor.svg": { bg: "#34e0a1", scale: 0.7 },
  "airbnb.svg": { bg: "rgb(255 255 255 / 0.92)", scale: 0.6 },
  "linkedin.png": { bg: "#0a66c2", scale: 0.58 },
  "tiktok.svg": { bg: "#000000", scale: 0.58 },
  "youtube.svg": { bg: "rgb(255 255 255 / 0.92)", scale: 0.66 },
  "spotify.svg": { bg: "#000000", scale: 0.66 },
  "thefork.png": { bg: "rgb(255 255 255 / 0.92)", scale: 0.66 },
};

/** Un'icona come nella schermata vera: logo ufficiale del servizio (nome con
 * il punto, public/brand) o icona nostra colorata su riquadro chiaro. */
export function TileOrBrand({ name, delay, iconClass = "size-4" }: { name: string; delay?: number; iconClass?: string }) {
  const style = delay === undefined ? undefined : { animationDelay: `${delay}ms` };
  if (!name.includes(".")) {
    return (
      <span style={style}>
        <TileIcon name={name} colored className={iconClass} />
      </span>
    );
  }
  const scale = (BRANDS[name]?.scale ?? 0.66) * 100;
  return (
    <span className="site-vphone-brand" style={{ ...style, background: BRANDS[name]?.bg }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/brand/${name}`} alt="" loading="lazy" decoding="async" style={{ width: `${scale}%`, height: `${scale}%` }} />
    </span>
  );
}

function MiniPhone({ icons, photo }: { icons: string[]; photo: string }) {
  return (
    <span className="site-vphone" style={{ backgroundImage: `url(/sfondi/${photo}.webp)` }}>
      <span className="site-vphone-card" />
      <span className="site-vphone-grid">
        {icons.map((name, i) => (
          <TileOrBrand key={`${name}-${i}`} name={name} delay={i * 70} />
        ))}
      </span>
      <span className="site-vphone-bar" />
    </span>
  );
}

/** «Per chi è»: foto vera, telefono con le icone tipiche, link alla pagina. */
export function SitePhotoCards({ lang, items }: { lang: SiteLang; items: Audience[] }) {
  return (
    <ul className="site-photo-cards" data-testid="site-photo-cards">
      {items.map((item) => (
        <li key={item.key}>
          <Link href={sitePath(lang, item.page)} className="site-photo-card">
            <span className="site-photo" aria-hidden="true">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/sfondi/${item.photo}.webp`} alt="" loading="lazy" decoding="async" />
              <MiniPhone icons={item.icons} photo={item.photo} />
            </span>
            <span className="site-photo-text">
              <strong className="site-h3">{item.title}</strong>
              <span>{item.text}</span>
            </span>
            <span className="site-photo-go" aria-hidden="true">
              ↗
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** Dal nome al QR: tre scene (nome che si scrive, icone che compaiono, QR inquadrato). */
export function SiteVisualSteps({ items, name }: { items: { key: string; title: string; text?: string }[]; name: string }) {
  const scenes = [
    <span key="1" className="site-vstep-scene site-vstep-name">
      <span className="site-vstep-field">
        donkeytap.com/<b>{name}</b>
        <i />
      </span>
    </span>,
    <span key="2" className="site-vstep-scene site-vstep-tiles">
      <MiniPhone icons={["utensils", "phone", "whatsapp.svg", "clock", "google-maps.png", "instagram.webp", "wifi", "tripadvisor.svg", "star"]} photo="pasta-marmo" />
    </span>,
    <span key="3" className="site-vstep-scene site-vstep-scan" style={{ backgroundImage: "url(/sfondi/bistrot-giardino.webp)" }}>
      <span className="site-vstep-tent">
        <QrArt className="site-vstep-qr" />
      </span>
      <span className="site-vstep-beam" />
    </span>,
  ];
  return (
    <ol className="site-vsteps" data-testid="site-vsteps">
      {items.map((item, i) => (
        <li key={item.key} className="site-card site-vstep">
          <span aria-hidden="true">{scenes[i]}</span>
          <span className="site-vstep-n" aria-hidden="true">
            {i + 1}
          </span>
          <h3 className="site-h3">{item.title}</h3>
          {item.text ? <p>{item.text}</p> : null}
        </li>
      ))}
    </ol>
  );
}

/** Perché DonkeyTap: tre scene (niente download, QR sempre uguale, aggiornato subito). */
export function SiteWhyVisual({
  items,
  labels,
}: {
  items: { key: "noApp" | "sameQr" | "update"; title: string; text: string }[];
  labels: { open: string; closed: string };
}) {
  const scene = (key: string) => {
    if (key === "noApp")
      return (
        <span className="site-why-scene site-why-noapp">
          <span className="site-why-browser">
            <span>donkeytap.com/…</span>
          </span>
          <span className="site-why-dl">
            <TileIcon name="globe" className="size-7" />
          </span>
        </span>
      );
    if (key === "sameQr")
      return (
        <span className="site-why-scene site-why-same">
          {["mare-scogli", "pasta-marmo", "citta-viale"].map((p) => (
            <span key={p} className="site-why-print" style={{ backgroundImage: `url(/sfondi/${p}.webp)` }}>
              <QrArt className="site-vstep-qr" />
            </span>
          ))}
        </span>
      );
    return (
      <span className="site-why-scene site-why-update">
        <span className="site-why-status">
          <span>{labels.closed}</span>
          <span>{labels.open}</span>
        </span>
        <span className="site-why-toggle">
          <i />
        </span>
      </span>
    );
  };
  return (
    <ul className="site-why" data-testid="site-why">
      {items.map((item) => (
        <li key={item.key} className="site-card site-why-card">
          <span aria-hidden="true">{scene(item.key)}</span>
          <h3 className="site-h3">{item.title}</h3>
          {item.text ? <p>{item.text}</p> : null}
        </li>
      ))}
    </ul>
  );
}
