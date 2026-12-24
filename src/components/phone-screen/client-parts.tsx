"use client";

import { WifiOff } from "lucide-react";
import { Children, useCallback, useEffect, useRef, useState, useSyncExternalStore, type KeyboardEvent, type ReactNode } from "react";

import { LOCALE_COOKIE, LOCALE_NAMES, type Locale } from "@/lib/i18n/config";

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
  icon,
  labels,
}: {
  title: string;
  /** Icona già disegnata dal server (stile delle icone della barra). */
  icon: ReactNode;
  labels: { share: string; copied: string; failed: string };
}) {
  const [feedback, setFeedback] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  useEffect(() => () => clearTimeout(timer.current), []);

  function show(message: string) {
    setFeedback(message);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setFeedback(null), 2500);
  }

  async function share() {
    const url = window.location.href.split("#")[0] ?? window.location.href;
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      show(labels.copied);
    } catch {
      show(labels.failed);
    }
  }

  return (
    <>
      <button type="button" onClick={share} className="dt-action" data-testid="action-share" data-ev="share">
        {icon}
        <span className="dt-action-label">{labels.share}</span>
      </button>
      <p
        role="status"
        aria-live="polite"
        className={
          feedback
            ? "pointer-events-none absolute inset-x-4 -top-12 rounded-full bg-[var(--dt-text)] px-4 py-2 text-center text-sm text-[var(--dt-bg)]"
            : "sr-only"
        }
      >
        {feedback}
      </p>
    </>
  );
}

/* ------------------------------------------------------------------------ */
/* Selettore di lingua                                                       */
/* ------------------------------------------------------------------------ */

/**
 * Funziona anche senza JavaScript: è un modulo GET con ?lang=xx. Con
 * JavaScript la scelta si applica subito e resta in un cookie tecnico.
 */
export function LanguageSwitcher({
  current,
  options,
  labels,
}: {
  current: Locale;
  options: Locale[];
  labels: { language: string; change: string };
}) {
  const formRef = useRef<HTMLFormElement>(null);

  return (
    <form ref={formRef} method="get" className="flex items-center" data-testid="language-switcher">
      <label className="sr-only" htmlFor="dt-lang">
        {labels.language}
      </label>
      <select
        id="dt-lang"
        name="lang"
        defaultValue={current}
        className="dt-lang-select"
        onChange={(event) => {
          document.cookie = `${LOCALE_COOKIE}=${event.currentTarget.value}; path=/; max-age=31536000; samesite=lax`;
          formRef.current?.requestSubmit();
        }}
      >
        {options.map((lang) => (
          <option key={lang} value={lang} lang={lang}>
            {LOCALE_NAMES[lang]}
          </option>
        ))}
      </select>
      <noscript>
        <button type="submit" className="ml-2 underline">
          {labels.change}
        </button>
      </noscript>
    </form>
  );
}

/* ------------------------------------------------------------------------ */
/* Pagine di icone da sfogliare di lato                                     */
/* ------------------------------------------------------------------------ */

/**
 * Contenitore a scorrimento orizzontale con aggancio a ogni pagina
 * (scroll-snap): si sfoglia col dito, con i puntini e con le frecce della
 * tastiera. Senza JavaScript resta uno scorrimento orizzontale normale.
 */
export function PageScroller({
  children,
  labels,
}: {
  children: ReactNode;
  /** pageLabels[i]: "Pagina i+1 di N", già tradotto dal server. */
  labels: { pages: string; pageLabels: string[] };
}) {
  const ref = useRef<HTMLDivElement>(null);
  const total = Children.count(children);
  const [current, setCurrent] = useState(0);

  const goTo = useCallback((index: number) => {
    const el = ref.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(total - 1, index));
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // In una pagina da destra a sinistra scrollLeft è negativo.
    const dir = getComputedStyle(el).direction === "rtl" ? -1 : 1;
    el.scrollTo({ left: dir * clamped * el.clientWidth, behavior: reduce ? "auto" : "smooth" });
    // La prima pagina (6 righe sotto il riquadro) può essere più alta dello
    // schermo: i puntini stanno sotto, quindi chi li tocca va riportato
    // all'inizio della griglia, o non vedrebbe le prime icone della pagina.
    const top = el.getBoundingClientRect().top;
    if (top < 0) window.scrollBy({ top: top - 8, behavior: reduce ? "auto" : "smooth" });
  }, [total]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const onScroll = () => setCurrent(Math.round(Math.abs(el.scrollLeft) / Math.max(1, el.clientWidth)));
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, []);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === "ArrowRight") goTo(current + 1);
    else if (event.key === "ArrowLeft") goTo(current - 1);
    else return;
    event.preventDefault();
  }

  return (
    <>
      <div ref={ref} className="dt-pages" data-testid="tile-grid" data-page={current} onKeyDown={onKeyDown}>
        {children}
      </div>
      {total > 1 ? (
        <div role="group" aria-label={labels.pages} className="dt-dots" data-testid="page-dots">
          {Array.from({ length: total }, (_, i) => (
            <button
              key={i}
              type="button"
              aria-label={labels.pageLabels[i]}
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
