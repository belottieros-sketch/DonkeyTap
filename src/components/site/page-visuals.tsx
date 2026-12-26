import { QrArt } from "@/components/site/live-scenes";
import { Pop, SpinStage } from "@/components/site/spin-rows";
import { TileOrBrand } from "@/components/site/visuals";

/*
 * Immagini animate delle altre pagine del sito (richiesta di Eros del
 * 2026-12-26). Decorative (aria-hidden dentro SpinStage o qui): le scritte sono
 * testi già tradotti passati dalla pagina, nomi di piani o simboli.
 */

const Ok = ({ children }: { children?: React.ReactNode }) => (
  <span className="site-spin-ok">✓ {children}</span>
);

/** Prezzi: cosa cambia da Free a Pro e Business. */
export function PlansSpin({
  free,
  pro,
  business,
  noBrand,
  customBg,
  showcase,
}: Record<
  "free" | "pro" | "business" | "noBrand" | "customBg" | "showcase",
  string
>) {
  return (
    <SpinStage
      photo="valle-tramonto"
      icons={[
        "utensils",
        "phone",
        "whatsapp.svg",
        "clock",
        "google-maps.png",
        "instagram.webp",
        "wifi",
        "star",
        "images",
        "globe",
        "mail",
        "map-pin",
      ]}
    >
      <Pop at="tl" z={120} delay={0}>
        <span className="site-plan-tag">{free}</span>
        <span className="site-spin-lines">
          <small className="site-plan-brand">DONK∃Y LAB</small>
        </span>
      </Pop>
      <Pop at="r" z={90} delay={700}>
        <span className="site-plan-tag site-plan-pro">{pro}</span>
        <span className="site-spin-lines">
          <Ok>{noBrand}</Ok>
          <Ok>{customBg}</Ok>
        </span>
      </Pop>
      <Pop at="bl" z={140} delay={1400}>
        <span className="site-plan-tag site-plan-business">{business}</span>
        <span className="site-plan-pages" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="site-spin-lines">
          <small>{showcase}</small>
        </span>
      </Pop>
    </SpinStage>
  );
}

/** Generatore QR: il cartoncino sul tavolo e il telefono che lo apre. */
export function QrSpin() {
  return (
    <SpinStage
      photo="bistrot-giardino"
      icons={[
        "utensils",
        "phone",
        "whatsapp.svg",
        "clock",
        "google-maps.png",
        "instagram.webp",
        "tripadvisor.svg",
        "wifi",
        "star",
        "images",
        "globe",
        "map-pin",
      ]}
    >
      <Pop at="tl" z={140} delay={0}>
        <span className="site-qr-card">
          <QrArt className="site-spin-qr" />
        </span>
      </Pop>
      <Pop at="r" z={90} delay={700}>
        <span className="site-qr-beam" aria-hidden="true" />
        <Ok />
      </Pop>
      <Pop at="bl" z={120} delay={1400}>
        <span className="site-spin-brand">
          <TileOrBrand name="link" iconClass="size-5" />
        </span>
        <span className="site-spin-url">
          donkeytap.com/q/<b>7Kp2</b>
        </span>
      </Pop>
    </SpinStage>
  );
}

/** Domande frequenti: domande e risposte che arrivano. */
export function FaqSpin({ groups }: { groups: string[] }) {
  return (
    <SpinStage
      photo="mare-di-nuvole"
      icons={[
        "message-square",
        "message-circle",
        "phone",
        "whatsapp.svg",
        "mail",
        "globe",
        "link",
        "star",
        "clock",
        "wifi",
        "utensils",
        "user-plus",
      ]}
    >
      {groups.slice(0, 3).map((g, i) => (
        <Pop
          key={g}
          at={(["tl", "r", "bl"] as const)[i]}
          z={[120, 90, 140][i]}
          delay={i * 700}
        >
          <span className="site-faq-q" aria-hidden="true">
            ?
          </span>
          <span className="site-spin-lines">
            <b>{g}</b>
            <span className="site-spin-doc">
              <i />
              <i />
            </span>
          </span>
        </Pop>
      ))}
    </SpinStage>
  );
}

/** Contatti: i modi per scriverci. */
export function ContactSpin({
  email,
  write,
}: {
  email: string;
  write: string;
}) {
  return (
    <SpinStage
      photo="citta-acqua"
      icons={[
        "mail",
        "phone",
        "whatsapp.svg",
        "message-circle",
        "globe",
        "map-pin",
        "clock",
        "contact",
        "linkedin.png",
        "instagram.webp",
        "star",
        "user-plus",
      ]}
    >
      <Pop at="tl" z={120} delay={0}>
        <span className="site-spin-brand">
          <TileOrBrand name="mail" iconClass="size-5" />
        </span>
        <span className="site-spin-lines">
          <b>{email}</b>
        </span>
      </Pop>
      <Pop at="r" z={90} delay={700}>
        <span className="site-chat" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </Pop>
      <Pop at="bl" z={140} delay={1400}>
        <Ok>{write}</Ok>
      </Pop>
    </SpinStage>
  );
}

/** Soluzioni su misura: schermate di software disegnate, che si animano. */
export function CustomScreens() {
  return (
    <div className="site-soft-scene" aria-hidden="true">
      <div className="site-soft-window">
        <div className="site-soft-top">
          <i />
          <i />
          <i />
        </div>
        <div className="site-soft-body">
          <div className="site-soft-side">
            {[
              "landmark",
              "calendar-check",
              "contact",
              "file-text",
              "clipboard-list",
            ].map((n) => (
              <TileOrBrand key={n} name={n} />
            ))}
          </div>
          <div className="site-soft-main">
            <div className="site-soft-kpis">
              <b>128</b>
              <b>94%</b>
              <b>12</b>
            </div>
            <div className="site-soft-chart">
              {[30, 46, 38, 62, 54, 78, 70, 92].map((h, i) => (
                <i
                  key={i}
                  style={{ height: `${h}%`, animationDelay: `${i * 90}ms` }}
                />
              ))}
            </div>
            <div className="site-soft-rows">
              <i />
              <i />
              <i />
            </div>
          </div>
        </div>
      </div>
      <div className="site-soft-phone">
        <div className="site-spin-grid">
          {[
            "calendar-check",
            "contact",
            "file-text",
            "clock",
            "star",
            "mail",
            "phone",
            "map-pin",
          ].map((n) => (
            <TileOrBrand key={n} name={n} />
          ))}
        </div>
      </div>
    </div>
  );
}

/** Licenza: anello che si riempie fino alle licenze già date. */
export function LicenceRing({
  given,
  total,
}: {
  given: number;
  total: number;
}) {
  const share = total > 0 ? Math.min(1, given / total) : 0;
  const c = 2 * Math.PI * 52;
  return (
    <div className="site-ring" aria-hidden="true">
      <svg viewBox="0 0 120 120">
        <circle cx="60" cy="60" r="52" className="site-ring-bg" />
        <circle
          cx="60"
          cy="60"
          r="52"
          className="site-ring-fg"
          strokeDasharray={c}
          style={{
            ["--ring-off" as string]: `${c * (1 - share)}`,
            ["--ring-full" as string]: `${c}`,
          }}
        />
      </svg>
      <span>
        <b>{given}</b>/{total}
      </span>
    </div>
  );
}
