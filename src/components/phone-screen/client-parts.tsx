"use client";

import { WifiOff } from "lucide-react";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

import { ROWS, layoutPages, rowsThatFit, usedRows } from "@/lib/screen/pages";
import { ShareLinks, type ShareLabels } from "@/components/share-links";


/* ------------------------------------------------------------------------ */
/* Avviso di connessione assente                                             */
/* ------------------------------------------------------------------------ */

function subscribeOnline(callback: () => void) {
  window.addEventListener("online", callback);
  window.addEventListener("offline", callback);
  return () => {
    window.removeEventListener("online", callback);
    window.removeEventListener("offline", callback);
  };
}

export function OfflineBanner({ message }: { message: string }) {
  const online = useSyncExternalStore(
    subscribeOnline,
    () => navigator.onLine,
    () => true,
  );
  return (
    <div role="status" aria-live="polite" data-testid="offline-banner" data-offline={!online}>
      {online ? null : (
        <p className="flex items-center gap-2 bg-[var(--dt-text)] px-4 py-2 text-sm text-[var(--dt-bg)]">
          <WifiOff aria-hidden="true" className="size-4 shrink-0" />
          {message}
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Condividi                                                                 */
/* ------------------------------------------------------------------------ */

export function ShareButton({
  title,
  path,
  icon,
  labels,
}: {
  title: string;
  /** Indirizzo della schermata (/{nome}): il dominio è quello che il visitatore sta usando. */
  path: string;
  /** Icona già disegnata dal server (stile delle icone della barra). */
  icon: ReactNode;
  labels: ShareLabels & { share: string; title: string; close: string };
}) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    opener.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  return (
    <>
      <button
        ref={opener}
        type="button"
        onClick={() => setOpen(true)}
        className="dt-action"
        aria-haspopup="dialog"
        aria-expanded={open}
        data-testid="action-share"
        data-ev="share"
      >
        {icon}
        <span className="dt-action-label">{labels.share}</span>
      </button>
      {open ? (
        <div className="dt-sheet-backdrop" onClick={close}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="dt-share-title"
            className="dt-sheet"
            data-testid="share-sheet"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="dt-share-title" className="dt-break text-xl font-bold">
                {labels.title}
              </h2>
              <button type="button" onClick={close} className="dt-sheet-close" autoFocus>
                {labels.close}
              </button>
            </div>
            <ShareLinks url={`${window.location.origin}${path}`} title={title} labels={labels} />
          </div>
        </div>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------------ */
/* Pagine di icone da sfogliare di lato                                     */
/* ------------------------------------------------------------------------ */

/**
 * Pagine di icone da sfogliare di lato (T1.5). Decisioni di Eros del
 * 2026-12-24: 6 righe sotto il riquadro del profilo se ci stanno, altrimenti
 * 5, così la schermata non scorre in verticale e il marchio resta in vista.
 * Il server disegna 6 righe; nel browser si misura lo spazio fino alla barra
 * (o al marchio) e si rifanno le pagine. Da computer si sfoglia anche
 * trascinando con il mouse; frecce e puntini come sempre.
 */
export function PageScroller({
  head,
  tiles,
  empty,
  labels,
}: {
  /** Riquadro del profilo e avviso, in cima alla prima pagina. */
  head: ReactNode;
  /** Le icone già disegnate, nell'ordine del titolare; `size` 2 = icona grande 2×2 (L2). */
  tiles: { key: string; node: ReactNode; size: 1 | 2 }[];
  /** Al posto della griglia se non ci sono icone. */
  empty: ReactNode;
  /** page: «Pagina {page} di {total}», con i segnaposto. */
  labels: { pages: string; tiles: string; page: string };
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [rows, setRows] = useState<{ first: number; rest: number }>({ first: ROWS, rest: ROWS });
  const pages = layoutPages(
    tiles.map((t) => t.size),
    rows,
  );
  const total = pages.length;
  const [current, setCurrent] = useState(0);
  const pageLabel = (i: number) => labels.page.replace("{page}", String(i + 1)).replace("{total}", String(total));

  // Quante righe stanno tra la griglia e la barra (o il marchio) in basso.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const grid = el.querySelector<HTMLElement>(".dt-page .dt-grid");
      const rendered = Number(grid?.dataset.used ?? 0);
      if (!grid || rendered === 0) return;
      // Dentro una cornice (demo del sito, anteprima dell'editor) le parti fisse
      // stanno nella cornice; altrimenti nello schermo.
      const frame = el.closest<HTMLElement>("[data-phone-frame]");
      const origin = frame ? frame.getBoundingClientRect().top : 0;
      const scroll = frame ? 0 : window.scrollY;
      const phone = el.closest(".dt-phone") ?? document;
      let limit = frame ? frame.clientHeight : window.innerHeight;
      for (const selector of [".dt-action-bar", ".dt-brand-docked"]) {
        const fixed = phone.querySelector<HTMLElement>(selector);
        if (fixed && fixed.offsetParent !== null) limit = Math.min(limit, fixed.getBoundingClientRect().top - origin);
      }
      const dots = 44;
      const gap = parseFloat(getComputedStyle(grid).rowGap) || 0;
      const pitch = (grid.getBoundingClientRect().height + gap) / rendered;
      if (pitch <= 0) return;
      const fit = (top: number) => Math.floor((limit - dots - (top - origin + scroll) + gap) / pitch);
      const first = rowsThatFit(fit(grid.getBoundingClientRect().top));
      const rest = rowsThatFit(fit(el.getBoundingClientRect().top + 4));
      setRows((now) => (now.first === first && now.rest === rest ? now : { first, rest }));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    window.addEventListener("resize", measure);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, []);

  const goTo = useCallback((index: number) => {
    const el = ref.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(total - 1, index));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // In una pagina da destra a sinistra scrollLeft è negativo.
    const dir = getComputedStyle(el).direction === "rtl" ? -1 : 1;
    el.scrollTo({ left: dir * clamped * el.clientWidth, behavior: reduce ? "auto" : "smooth" });
    // Su schermi molto bassi la prima pagina può superare lo schermo: chi tocca
    // i puntini torna all'inizio della griglia.
    const top = el.getBoundingClientRect().top;
    if (top < 0 && !el.closest("[data-phone-frame]")) window.scrollBy({ top: top - 8, behavior: reduce ? "auto" : "smooth" });
  }, [total]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => setCurrent(Math.round(Math.abs(el.scrollLeft) / Math.max(1, el.clientWidth)));
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  // Trascinare con il mouse (computer): oltre 40 px si passa alla pagina accanto.
  const drag = useRef<{ x: number; moved: boolean } | null>(null);
  function onPointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" || event.button !== 0 || total < 2) return;
    ref.current?.removeAttribute("data-dragged");
    drag.current = { x: event.clientX, moved: false };
  }
  function onPointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    const start = drag.current;
    if (!start || start.moved) return;
    const dx = event.clientX - start.x;
    if (Math.abs(dx) > 40) {
      start.moved = true;
      // Segno visibile anche a chi ascolta il clic più in alto (telefono del sito).
      ref.current?.setAttribute("data-dragged", "");
      goTo(current + (dx < 0 ? 1 : -1));
    }
  }
  function onPointerUp() {
    if (drag.current && !drag.current.moved) drag.current = null;
  }
  // Dopo un trascinamento il clic non apre l'icona sotto il mouse.
  function onClickCapture(event: ReactMouseEvent<HTMLDivElement>) {
    if (drag.current?.moved) {
      event.preventDefault();
      event.stopPropagation();
    }
    drag.current = null;
    ref.current?.removeAttribute("data-dragged");
  }

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowRight") goTo(current + 1);
    else if (event.key === "ArrowLeft") goTo(current - 1);
    else return;
    event.preventDefault();
  }

  return (
    <>
      <div
        ref={ref}
        className="dt-pages"
        data-testid="tile-grid"
        data-page={current}
        data-rows={rows.first}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onClickCapture={onClickCapture}
        onDragStart={(event) => event.preventDefault()}
      >
        {pages.map((items, i) => (
          <section key={i} className="dt-page" aria-label={total > 1 ? pageLabel(i) : labels.tiles}>
            {i === 0 ? head : null}
            {i === 0 && items.length === 0 ? (
              empty
            ) : (
              <ul className="dt-grid" data-used={usedRows(items)}>
                {items.map((slot) => {
                  const tile = tiles[slot.index]!;
                  return (
                    <li
                      key={tile.key}
                      data-size={slot.size === 2 ? "large" : undefined}
                      style={{ gridColumn: `${slot.col} / span ${slot.size}`, gridRow: `${slot.row} / span ${slot.size}` }}
                    >
                      {tile.node}
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ))}
      </div>
      {total > 1 ? (
        <div role="group" aria-label={labels.pages} className="dt-dots" data-testid="page-dots">
          {Array.from({ length: total }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={pageLabel(i)}
              aria-current={i === current ? "true" : undefined}
              onClick={() => goTo(i)}
            />
          ))}
        </div>
      ) : null}
    </>
  );
}

/* ------------------------------------------------------------------------ */
/* Avvio con il marchio DonkeyTap (versione gratuita)                        */
/* ------------------------------------------------------------------------ */

/** Durata dell'avvio: 0,8 s (decisione di Eros, docs/PIANO-GRAFICA.md). */
export const SPLASH_MS = 800;

/**
 * Logo a tutto schermo alla prima apertura della sessione. Lo accende lo
 * script in linea di `BrandSplashGate` (attributo data-dt-splash su <html>)
 * prima che la pagina si disegni; qui si spegne dopo 0,8 s o al tocco, così
 * non riparte tornando da un pannello. Decorativo: nascosto ai lettori di
 * schermo; con "riduci movimento" non compare (CSS).
 */
export function BrandSplash({ children }: { children: ReactNode }) {
  const [hidden, setHidden] = useState(false);
  const close = useCallback(() => {
    document.documentElement.dataset.dtSplash = "off";
    setHidden(true);
  }, []);
  useEffect(() => {
    const timer = window.setTimeout(close, SPLASH_MS);
    return () => window.clearTimeout(timer);
  }, [close]);
  if (hidden) return null;
  return (
    <div aria-hidden="true" className="dt-splash" data-testid="brand-splash" onClick={close}>
      {children}
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Copia: password del Wi-Fi e codici (C4)                                 */
/* ------------------------------------------------------------------------ */

export function CopyButton({
  value,
  icon,
  labels,
  testId = "wifi-copy",
  compact,
}: {
  value: string;
  icon: ReactNode;
  labels: { copy: string; copied: string; failed: string };
  testId?: string;
  /** Tasto piccolo accanto a un codice (blocco Codice). */
  compact?: boolean;
}) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  async function copy() {
    let message = labels.copied;
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      message = labels.failed;
    }
    setFeedback(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setFeedback(null), 2500);
  }

  return (
    <>
      <button type="button" onClick={copy} className={compact ? "dt-copy" : "dt-button"} data-testid={testId}>
        {icon}
        <span className={compact ? "sr-only" : undefined}>{labels.copy}</span>
      </button>
      <p role="status" aria-live="polite" className={feedback ? "dt-toast" : "sr-only"}>
        {feedback}
      </p>
    </>
  );
}

/* ------------------------------------------------------------------------ */
/* Salva (barra): contatto nel telefono o, con l'account (T5.5), in DonkeyTap */
/* ------------------------------------------------------------------------ */

export function SaveButton({
  icon,
  vcardHref,
  appHref,
  reportHref,
  phoneIcon,
  appIcon,
  labels,
}: {
  icon: ReactNode;
  vcardHref: string;
  /** Segnalazione della pagina (T6): senza account. */
  reportHref: string;
  /** Rubrica DonkeyTap (T5.5, U1): chiede l'accesso se serve, poi conferma il salvataggio. */
  appHref: string;
  phoneIcon: ReactNode;
  appIcon: ReactNode;
  labels: {
    save: string;
    title: string;
    close: string;
    phone: string;
    phoneHint: string;
    app: string;
    appHint: string;
    report: string;
  };
}) {
  const [open, setOpen] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const first = useRef<HTMLAnchorElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    opener.current?.focus();
  }, []);

  useEffect(() => {
    if (!open) return;
    first.current?.focus();
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, close]);

  return (
    <>
      <button
        ref={opener}
        type="button"
        onClick={() => setOpen(true)}
        className="dt-action"
        aria-haspopup="dialog"
        aria-expanded={open}
        data-testid="action-save"
        data-ev="save"
      >
        {icon}
        <span className="dt-action-label">{labels.save}</span>
      </button>
      {open ? (
        <div className="dt-sheet-backdrop" onClick={close}>
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="dt-save-title"
            className="dt-sheet"
            data-testid="save-sheet"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="dt-save-title" className="dt-break text-xl font-bold">
                {labels.title}
              </h2>
              <button type="button" onClick={close} className="dt-sheet-close">
                {labels.close}
              </button>
            </div>
            <a ref={first} href={vcardHref} download className="dt-option" data-testid="save-phone">
              {phoneIcon}
              <span>
                <b>{labels.phone}</b>
                <small>{labels.phoneHint}</small>
              </span>
            </a>
            <a href={appHref} className="dt-option dt-option-main" data-testid="save-app">
              {appIcon}
              <span>
                <b>{labels.app}</b>
                <small>{labels.appHint}</small>
              </span>
            </a>
            <a href={reportHref} className="dt-report-link" data-testid="report-link" rel="nofollow">
              {labels.report}
            </a>
          </div>
        </div>
      ) : null}
    </>
  );
}

/**
 * Conteggio dei tocchi (R5) sulla schermata pubblica: un segnale anonimo per
 * ogni elemento con data-ev (Chiama, WhatsApp, link, schede, Salva,
 * Condividi). Niente cookie né dati di chi tocca; mai nell'anteprima.
 */
export function EventBeacon({ slug }: { slug: string }) {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-ev]") : null;
      if (!target) return;
      const body = JSON.stringify({ s: slug, k: target.dataset.ev, t: target.dataset.evTile });
      try {
        if (!navigator.sendBeacon?.("/api/e", new Blob([body], { type: "application/json" }))) {
          void fetch("/api/e", { method: "POST", body, keepalive: true, headers: { "Content-Type": "application/json" } });
        }
      } catch {
        // Il conteggio non deve mai disturbare chi usa la pagina.
      }
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, [slug]);
  return null;
}
