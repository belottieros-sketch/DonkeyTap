"use client";

import dynamic from "next/dynamic";
import { useRef, useState, type KeyboardEvent, type MouseEvent } from "react";

import type { Locale } from "@/lib/i18n/config";
import type { Messages } from "@/lib/i18n/translator";
import { DEMO_KEYS, type DemoKey } from "@/lib/site/demo-keys";

// La schermata (componenti, dati d'esempio, traduttore) si scarica a parte,
// dopo il resto della pagina: il telefono non rallenta la prima apparizione
// del sito (fase 6, velocità). Disegnata solo nel browser, come prima.
const DemoScreen = dynamic(
  () => import("@/components/site/demo-screen").then((m) => m.DemoScreen),
  {
    ssr: false,
    loading: () => <div className="site-phone-wait" />,
  },
);

/**
 * Telefono interattivo della home (fase 2, docs/PIANO-SITO.md): la stessa
 * schermata delle pagine vere, con esempi inventati. I tocchi restano nella
 * home: le schede si aprono dentro il telefono, i collegamenti esterni (finti)
 * mostrano un avviso. Disegnato solo nel browser: lo stato che dipende dall'ora
 * è quello di chi guarda e il server non spende nulla (la schermata vera è in
 * demo-screen.tsx).
 */
export function DemoPhone({
  locale,
  messages,
  labels,
  only,
  poster,
}: {
  /** Sfondo del primo esempio, disegnato subito dal server sotto la schermata. */
  poster?: string;
  /** Un solo esempio, senza le linguette (pagine Ristoranti e Case vacanza). */
  only?: DemoKey;
  /** Lingua della pagina del sito: anche gli esempi la seguono. */
  locale: Locale;
  messages: Pick<Messages, "screen" | "wifi" | "owner" | "report" | "status">;
  labels: {
    choose: string;
    tabs: Record<DemoKey, string>;
    hint: string;
    fake: string;
    video: string;
    videoSoon: string;
  };
}) {
  const [current, setCurrent] = useState<DemoKey>(only ?? "restaurant");
  const [panel, setPanel] = useState<string | null>(null);
  const [notice, setNotice] = useState(false);
  // Da PC: il telefono o il filmato va grande dove sta il mouse (richiesta di
  // Eros del 2026-12-25); quello piccolo resta fermo finché non lo si punta.
  const [focus, setFocus] = useState<"phone" | "video">("phone");
  const scroller = useRef<HTMLDivElement>(null);
  const tabs = useRef<Record<string, HTMLButtonElement | null>>({});
  // Indirizzo finto con #: nessun motore di ricerca lo segue come pagina.
  const base = `#esempio-${current}`;

  function choose(key: DemoKey) {
    setCurrent(key);
    setPanel(null);
    setNotice(false);
    scroller.current?.scrollTo({ top: 0 });
  }

  function onTabKey(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step =
      event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next =
      DEMO_KEYS[(index + step + DEMO_KEYS.length) % DEMO_KEYS.length];
    choose(next);
    tabs.current[next]?.focus();
  }

  // I collegamenti della schermata: schede dentro il telefono, "Crea" vero, il resto finto.
  function onClick(event: MouseEvent<HTMLDivElement>) {
    const target = event.target as HTMLElement;
    // Clic alla fine di uno sfoglio col mouse: lo ferma la griglia (PageScroller).
    if (target.closest("[data-dragged]")) return;
    const anchor = target.closest("a");
    if (!anchor) return;
    const href = anchor.getAttribute("href") ?? "";
    if (href.startsWith("/crea")) return;
    event.preventDefault();
    if (href.startsWith(`${base}/i/`)) {
      setPanel(href.slice(base.length + 3).split(/[?#]/)[0]);
      setNotice(false);
      scroller.current?.scrollTo({ top: 0 });
    } else if (href === base || href.startsWith(`${base}?`)) {
      setPanel(null);
      setNotice(false);
    } else {
      setNotice(true);
    }
  }

  return (
    <div className="site-demo" data-testid="demo-phone">
      {only ? null : (
        <div
          role="tablist"
          aria-label={labels.choose}
          className="site-demo-tabs"
        >
          {DEMO_KEYS.map((key, i) => (
            <button
              key={key}
              ref={(el) => {
                tabs.current[key] = el;
              }}
              type="button"
              role="tab"
              id={`demo-tab-${key}`}
              aria-selected={key === current}
              aria-controls="demo-panel"
              tabIndex={key === current ? 0 : -1}
              className="site-demo-tab"
              onClick={() => choose(key)}
              onKeyDown={(event) => onTabKey(event, i)}
              data-testid={`demo-tab-${key}`}
            >
              {labels.tabs[key]}
            </button>
          ))}
        </div>
      )}

      <div className="site-demo-stage" data-focus={focus}>
        <div
          className="site-demo-slot"
          onPointerEnter={() => setFocus("phone")}
          onFocus={() => setFocus("phone")}
        >
          <div
            role={only ? "region" : "tabpanel"}
            id="demo-panel"
            aria-labelledby={only ? undefined : `demo-tab-${current}`}
            aria-label={only ? labels.tabs[current] : undefined}
            className="site-phone-frame"
            data-phone-frame
            onClickCapture={onClick}
          >
            {poster ? (
              // Sotto lo sfondo vero (z-index più basso): si vede finché la
              // schermata non è pronta, poi resta coperto. Fase 6, velocità.
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={poster}
                alt=""
                className="site-phone-poster"
                fetchPriority="high"
                decoding="async"
              />
            ) : null}
            <div
              ref={scroller}
              className="site-phone-scroll"
              data-panel={panel ? "" : undefined}
            >
              <DemoScreen
                current={current}
                panel={panel}
                locale={locale}
                messages={messages}
              />
            </div>
            {notice ? (
              <p
                role="status"
                className="site-demo-notice"
                data-testid="demo-notice"
              >
                {labels.fake}
              </p>
            ) : null}
          </div>
        </div>

        {/* Spazio per il filmato di questo esempio (Higgsfield, a sito finito). */}
        <figure
          className="site-video site-video-tall"
          data-testid={`demo-video-${current}`}
          onPointerEnter={() => setFocus("video")}
        >
          <span className="site-video-play" aria-hidden="true">
            ▶
          </span>
          <figcaption>
            <strong>
              {labels.video.replace("{type}", labels.tabs[current])}
            </strong>
            <span>{labels.videoSoon}</span>
          </figcaption>
        </figure>
      </div>
      <p className="site-demo-hint">{labels.hint}</p>
    </div>
  );
}
