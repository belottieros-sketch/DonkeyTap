import type { ReactNode } from "react";

import { QrArt } from "@/components/site/live-scenes";
import { Pop, SpinStage, Widgets, type SpinLabels } from "@/components/site/spin-rows";
import { TileOrBrand } from "@/components/site/visuals";

/*
 * Telefono che gira per le pagine dei tipi di attività (richiesta di Eros del
 * 2026-12-26: «immagini e animazioni su tutte le pagine»). Le prime 3 funzioni
 * di ogni pagina hanno un telefono con i loro riquadri; le scritte dei
 * riquadri sono i titoli delle funzioni (già tradotti) o simboli senza parole.
 */

export type SectorKey = "restaurant" | "rental" | "town" | "business" | "person" | "hotel";

const PHONES: Record<SectorKey, { photo: string; icons: string[] }> = {
  restaurant: {
    photo: "bistrot-giardino",
    icons: ["utensils", "phone", "whatsapp.svg", "clock", "google-maps.png", "instagram.webp", "tripadvisor.svg", "thefork.png", "wifi", "star", "shopping-bag", "images"],
  },
  rental: {
    photo: "mare-scogli",
    icons: ["wifi", "key-round", "scroll-text", "compass", "whatsapp.svg", "airbnb.svg", "google-maps.png", "clock", "washing-machine", "sun", "map-pin", "phone"],
  },
  town: {
    photo: "citta-viale",
    icons: ["landmark", "clock", "megaphone", "siren", "recycle", "pharmacy", "calendar-check", "compass", "map-pin", "phone", "mail", "globe"],
  },
  business: {
    photo: "citta-acqua",
    icons: ["phone", "whatsapp.svg", "mail", "file-text", "google-maps.png", "linkedin.png", "star", "clock", "globe", "briefcase", "camera", "map-pin"],
  },
  person: {
    photo: "montagne-alba",
    icons: ["contact", "instagram.webp", "linkedin.png", "tiktok.svg", "youtube.svg", "whatsapp.svg", "calendar-check", "images", "mail", "globe", "link", "user-plus"],
  },
  hotel: {
    photo: "citta-tramonto",
    icons: ["wifi", "contact", "utensils", "compass", "log-out", "star", "phone", "whatsapp.svg", "google-maps.png", "sun", "washing-machine", "map-pin"],
  },
};

function Card({ icon, title, sub }: { icon: string; title: string; sub?: ReactNode }) {
  return (
    <>
      <span className="site-spin-brand">
        <TileOrBrand name={icon} iconClass="size-5" />
      </span>
      <span className="site-spin-lines">
        <b>{title}</b>
        {sub ? <small>{sub}</small> : null}
      </span>
    </>
  );
}

const Stars = () => <span className="site-spin-stars">★★★★★</span>;
const Times = ({ items }: { items: string[] }) => (
  <span className="site-spin-langs">
    {items.map((t, i) => (
      <em key={t} style={{ animationDelay: `${i * 1.2}s` }}>
        {t}
      </em>
    ))}
  </span>
);
const Lines = () => (
  <span className="site-spin-doc" aria-hidden="true">
    <i />
    <i />
    <i />
  </span>
);

/** Riquadri per una funzione: `f` sono i titoli delle funzioni della pagina. */
function SectorWidgets({ sector, feature, f, l }: { sector: SectorKey; feature: string; f: Record<string, string>; l: SpinLabels }) {
  const key = `${sector}.${feature}`;
  switch (key) {
    case "restaurant.menu":
      return <Widgets kind="menu" l={l} />;
    case "restaurant.book":
    case "person.booking":
      return (
        <>
          <Pop at="tl" z={120} delay={0}>
            <Card icon="calendar-check" title={f[feature]} sub={<span className="site-spin-ok">✓</span>} />
          </Pop>
          <Pop at="r" z={90} delay={700}>
            <Times items={["19:30", "20:00", "20:30"]} />
          </Pop>
          <Pop at="bl" z={140} delay={1400}>
            <span className="site-spin-brand">
              <TileOrBrand name="phone" />
              <TileOrBrand name="whatsapp.svg" />
            </span>
          </Pop>
        </>
      );
    case "restaurant.reviews":
    case "business.reviews":
      return (
        <>
          <Pop at="tl" z={120} delay={0}>
            <Card icon="google-maps.png" title="Google" sub={<Stars />} />
          </Pop>
          <Pop at="r" z={90} delay={700}>
            <Card icon="tripadvisor.svg" title="Tripadvisor" sub={<Stars />} />
          </Pop>
          <Pop at="bl" z={140} delay={1400}>
            <Card icon="star" title={f[feature]} />
          </Pop>
        </>
      );
    case "rental.wifi":
    case "hotel.wifi":
      return (
        <>
          <Pop at="tl" z={120} delay={0}>
            <Card icon="wifi" title="Wi-Fi" sub={<span className="site-spin-btn">{l.copy}</span>} />
          </Pop>
          <Pop at="r" z={90} delay={700}>
            <QrArt className="site-spin-qr" />
          </Pop>
          <Pop at="bl" z={140} delay={1400}>
            <span className="site-spin-ok">✓ {f[feature]}</span>
          </Pop>
        </>
      );
    case "rental.guide":
      return (
        <>
          <Pop at="tl" z={120} delay={0}>
            <Card icon="scroll-text" title={f[feature]} sub={<Lines />} />
          </Pop>
          <Pop at="r" z={90} delay={700}>
            <span className="site-spin-brand">
              <TileOrBrand name="washing-machine" />
              <TileOrBrand name="sun" />
              <TileOrBrand name="compass" />
            </span>
          </Pop>
          <Pop at="bl" z={140} delay={1400}>
            <Card icon="clock" title={l.checkout} />
          </Pop>
        </>
      );
    case "rental.codes":
      return (
        <>
          <Pop at="tl" z={120} delay={0}>
            <Card icon="key-round" title={l.keybox} sub={<span className="site-spin-dots">PIN • • • •</span>} />
          </Pop>
          <Pop at="r" z={90} delay={700}>
            <span className="site-spin-keypad" aria-hidden="true">
              {Array.from({ length: 9 }, (_, i) => (
                <i key={i} style={{ animationDelay: `${(i % 4) * 0.5}s` }} />
              ))}
            </span>
          </Pop>
          <Pop at="bl" z={140} delay={1400}>
            <span className="site-spin-ok">✓ {f[feature]}</span>
          </Pop>
        </>
      );
    case "town.offices":
      return (
        <>
          <Pop at="tl" z={120} delay={0}>
            <Card icon="landmark" title={f[feature]} sub="09:00 – 14:00" />
          </Pop>
          <Pop at="r" z={90} delay={700}>
            <span className="site-spin-brand">
              <TileOrBrand name="phone" />
              <TileOrBrand name="mail" />
              <TileOrBrand name="google-maps.png" />
            </span>
          </Pop>
          <Pop at="bl" z={140} delay={1400}>
            <Card icon="clock" title={f.hours ?? f[feature]} />
          </Pop>
        </>
      );
    case "town.alerts":
      return (
        <>
          <Pop at="tl" z={120} delay={0}>
            <Card icon="megaphone" title={f[feature]} sub={<Lines />} />
          </Pop>
          <Pop at="r" z={90} delay={700}>
            <Card icon="siren" title="112" />
          </Pop>
          <Pop at="bl" z={140} delay={1400}>
            <Card icon="calendar-check" title={f.events ?? f[feature]} />
          </Pop>
        </>
      );
    case "town.trash":
      return (
        <>
          <Pop at="tl" z={120} delay={0}>
            <Card icon="recycle" title={f[feature]} />
          </Pop>
          <Pop at="r" z={90} delay={700}>
            <span className="site-spin-bins" aria-hidden="true">
              <i style={{ background: "#2563eb" }} />
              <i style={{ background: "#eab308" }} />
              <i style={{ background: "#16a34a" }} />
              <i style={{ background: "#78716c" }} />
            </span>
          </Pop>
          <Pop at="bl" z={140} delay={1400}>
            <Card icon="clock" title="07:00" />
          </Pop>
        </>
      );
    case "business.contacts":
    case "person.contact":
      return (
        <>
          <Pop at="tl" z={120} delay={0}>
            <span className="site-spin-avatar">DT</span>
            <span className="site-spin-lines">
              <b>{f[feature]}</b>
              <small className="site-spin-ok">✓ {l.saved}</small>
            </span>
          </Pop>
          <Pop at="r" z={90} delay={700}>
            <span className="site-spin-brand">
              <TileOrBrand name="phone" />
              <TileOrBrand name="whatsapp.svg" />
              <TileOrBrand name="mail" />
            </span>
          </Pop>
          <Pop at="bl" z={140} delay={1400}>
            <Card icon="user-plus" title="vCard" />
          </Pop>
        </>
      );
    case "business.quote":
      return (
        <>
          <Pop at="tl" z={120} delay={0}>
            <Card icon="file-text" title={f[feature]} sub={<Lines />} />
          </Pop>
          <Pop at="r" z={90} delay={700}>
            <span className="site-spin-toggle" aria-hidden="true">
              <i />
            </span>
          </Pop>
          <Pop at="bl" z={140} delay={1400}>
            <span className="site-spin-ok">✓</span>
            <span className="site-spin-brand">
              <TileOrBrand name="mail" />
            </span>
          </Pop>
        </>
      );
    case "person.social":
      return (
        <>
          <Pop at="tl" z={120} delay={0}>
            <Card icon="instagram.webp" title="Instagram" />
          </Pop>
          <Pop at="r" z={90} delay={700}>
            <span className="site-spin-brand">
              <TileOrBrand name="linkedin.png" />
              <TileOrBrand name="tiktok.svg" />
              <TileOrBrand name="youtube.svg" />
            </span>
          </Pop>
          <Pop at="bl" z={140} delay={1400}>
            <span className="site-spin-url">
              donkeytap.com/<b>{l.name}</b>
            </span>
          </Pop>
        </>
      );
    case "hotel.desk":
      return (
        <>
          <Pop at="tl" z={120} delay={0}>
            <Card icon="contact" title={f[feature]} sub="24/7" />
          </Pop>
          <Pop at="r" z={90} delay={700}>
            <span className="site-spin-brand">
              <TileOrBrand name="phone" />
              <TileOrBrand name="whatsapp.svg" />
            </span>
          </Pop>
          <Pop at="bl" z={140} delay={1400}>
            <Times items={["IT", "EN", "ES", "DE", "RU"]} />
          </Pop>
        </>
      );
    case "hotel.breakfast":
      return (
        <>
          <Pop at="tl" z={120} delay={0}>
            <Card icon="utensils" title={f[feature]} sub="07:30 – 10:30" />
          </Pop>
          <Pop at="r" z={90} delay={700}>
            <span className="site-spin-brand">
              <TileOrBrand name="sun" />
            </span>
          </Pop>
          <Pop at="bl" z={140} delay={1400}>
            <Card icon="compass" title={f.trips ?? f[feature]} />
          </Pop>
        </>
      );
    default:
      return (
        <Pop at="tl" z={120} delay={0}>
          <Card icon="star" title={f[feature]} />
        </Pop>
      );
  }
}

export function SectorSpin({ sector, feature, f, labels }: { sector: SectorKey; feature: string; f: Record<string, string>; labels: SpinLabels }) {
  return (
    <SpinStage {...PHONES[sector]}>
      <SectorWidgets sector={sector} feature={feature} f={f} l={labels} />
    </SpinStage>
  );
}
