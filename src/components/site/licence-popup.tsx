"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import type { LicenceCounter } from "@/lib/site/public-licences";

/** Chiave della sessione: la finestra compare una volta per visita, non a ogni pagina. */
const SEEN = "dt_licence_seen";

/** «Ne restano 993 su 1.000» con la barra: solo numeri veri dal database. */
export function LicenceCount({
  counter,
  left,
  given,
  lang,
}: {
  counter: LicenceCounter;
  /** Con i segnaposto {left} e {total}. */
  left: string;
  /** Con il segnaposto {given}. */
  given: string;
  lang: string;
}) {
  const n = new Intl.NumberFormat(lang);
  const rest = Math.max(0, counter.total - counter.given);
  const share = counter.total > 0 ? Math.min(100, (counter.given / counter.total) * 100) : 100;
  return (
    <div className="site-licence-count" data-testid="licence-count">
      <p className="site-licence-left">
        {left.replace("{left}", n.format(rest)).replace("{total}", n.format(counter.total))}
      </p>
      <div className="site-licence-bar" aria-hidden="true">
        <span style={{ width: `${Math.max(share, 2)}%` }} />
      </div>
      <p className="site-small">{given.replace("{given}", n.format(counter.given))}</p>
    </div>
  );
}

/**
 * Finestra all'apertura del sito (decisione di Eros del 2026-12-24): le prime
 * licenze gratuite, il contatore vero e il pulsante verso il modulo. Compare a
 * ogni visita (una volta per sessione del browser); si chiude con la ✕, con
 * «Più tardi» o con Esc. Un <dialog> nativo tiene il fuoco dentro la finestra.
 */
export function LicencePopup({
  counter,
  href,
  lang,
  labels,
}: {
  counter: LicenceCounter | null;
  href: string;
  lang: string;
  labels: { eyebrow: string; title: string; text: string; left: string; given: string; cta: string; close: string; later: string };
}) {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    try {
      if (sessionStorage.getItem(SEEN)) return;
      sessionStorage.setItem(SEEN, "1");
    } catch {
      // Senza memoria della sessione la finestra compare comunque una volta per pagina.
    }
    if (typeof el.showModal === "function") el.showModal();
  }, []);

  const close = () => dialog.current?.close();

  return (
    <dialog
      ref={dialog}
      className="site-licence-popup"
      aria-labelledby="licence-popup-title"
      data-testid="licence-popup"
      onClick={(event) => {
        // Un tocco fuori dalla scheda chiude la finestra.
        if (event.target === dialog.current) close();
      }}
    >
      <div className="site-licence-card">
        <button type="button" className="site-licence-x" onClick={close} aria-label={labels.close} data-testid="licence-popup-close">
          <span aria-hidden="true">✕</span>
        </button>
        {/* eslint-disable-next-line @next/next/no-img-element -- logo vettoriale DonkeyTap */}
        <img src="/brand/donkeytap.svg" alt="" className="site-licence-logo" width={168} height={42} />
        <p className="site-licence-wordmark" aria-hidden="true">
          DIGITAL TAP
        </p>
        <p className="site-eyebrow">{labels.eyebrow}</p>
        <h2 id="licence-popup-title" className="site-licence-title">
          {labels.title}
        </h2>
        <p className="site-licence-text">{labels.text}</p>
        {counter ? <LicenceCount counter={counter} left={labels.left} given={labels.given} lang={lang} /> : null}
        <Link href={href} className="site-button site-licence-cta" onClick={close} data-testid="licence-popup-cta">
          {labels.cta}
        </Link>
        <button type="button" className="site-licence-later" onClick={close}>
          {labels.later}
        </button>
      </div>
    </dialog>
  );
}
