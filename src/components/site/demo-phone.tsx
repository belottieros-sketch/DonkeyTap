"use client";

import { createTranslator } from "next-intl";
import {
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type MouseEvent,
} from "react";

import {
  PanelScreen,
  PhoneScreen,
  type Ctx,
} from "@/components/phone-screen/phone-screen";
import type { Locale } from "@/lib/i18n/config";
import { CHECK_KEYS, type OwnerPanel } from "@/lib/owner";
import type { Messages, Translator } from "@/lib/i18n/translator";
import { DEMO_KEYS, DEMO_SCREENS, type DemoKey } from "@/lib/site/demo-screens";

type PanelTile = Parameters<typeof PanelScreen>[0]["tile"];

const noop = () => () => {};

/**
 * Tasto del titolare al centro della barra (T6.1), con un pannello d'esempio:
 * le voci portano all'avviso «esempio» come gli altri collegamenti finti.
 */
function demoOwner(data: Ctx["data"], locale: Locale): OwnerPanel {
  const done = new Set(["logo", "tagline", "tiles", "bar", "published", "qr"]);
  return {
    id: "esempio",
    name: data.profile.name,
    // Le iniziali come nel riquadro in alto, nella lingua di chi guarda.
    default_language: data.profile.name[locale] ? locale : data.profile.defaultLanguage,
    logo: null,
    status: "published",
    checklist: CHECK_KEYS.map((key) => ({ key, done: done.has(key) })),
    week: { scan: 128, taps: 342 },
  };
}

/**
 * Telefono interattivo della home (fase 2, docs/PIANO-SITO.md): la stessa
 * schermata delle pagine vere, con esempi inventati. I tocchi restano nella
 * home: le schede si aprono dentro il telefono, i collegamenti esterni (finti)
 * mostrano un avviso. Disegnato solo nel browser: lo stato che dipende dall'ora
 * è quello di chi guarda e il server non spende nulla.
 */
export function DemoPhone({
  locale,
  messages,
  labels,
  only,
}: {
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
  const scroller = useRef<HTMLDivElement>(null);
  const tabs = useRef<Record<string, HTMLButtonElement | null>>({});
  const ready = useSyncExternalStore(
    noop,
    () => true,
    () => false,
  );
  const t = useMemo(
    () =>
      createTranslator({
        locale,
        messages: messages as Messages,
      }) as unknown as Translator,
    [locale, messages],
  );

  const data = DEMO_SCREENS[current];
  // Indirizzo finto con #: nessun motore di ricerca lo segue come pagina.
  const base = `#esempio-${current}`;
  const ctx: Ctx = { data, locale, t, basePath: base, query: "", heading: "h2", demoOwner: demoOwner(data, locale) };
  const tile = panel
    ? (data.tiles.find(
        (candidate) =>
          candidate.id === panel &&
          candidate.action.kind !== "external" &&
          candidate.action.kind !== "file",
      ) as PanelTile | undefined)
    : undefined;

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
    const anchor = (event.target as HTMLElement).closest("a");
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

      <div className="site-demo-stage">
        <div
          role={only ? "region" : "tabpanel"}
          id="demo-panel"
          aria-labelledby={only ? undefined : `demo-tab-${current}`}
          aria-label={only ? labels.tabs[current] : undefined}
          className="site-phone-frame"
          data-phone-frame
          onClickCapture={onClick}
        >
          <div ref={scroller} className="site-phone-scroll" data-panel={tile ? "" : undefined}>
            {ready ? (
              tile ? (
                <PanelScreen {...ctx} tile={tile} />
              ) : (
                <PhoneScreen {...ctx} />
              )
            ) : (
              <div className="site-phone-wait" />
            )}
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

        {/* Spazio per il filmato di questo esempio (Higgsfield, a sito finito). */}
        <figure
          className="site-video site-video-tall"
          data-testid={`demo-video-${current}`}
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
