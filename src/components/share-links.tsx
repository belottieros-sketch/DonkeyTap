"use client";

import { useEffect, useState } from "react";

/*
 * Condividi una pagina DonkeyTap (decisione di Eros del 2026-12-25): il QR
 * grande da far inquadrare a chi è vicino (l'NFC tra telefoni non è possibile
 * da un sito) e il link da mandare con WhatsApp, Telegram, email, SMS o
 * qualsiasi altra app. Lo usano la barra della schermata pubblica e l'editor.
 */

export type ShareLabels = {
  qrHint: string;
  whatsapp: string;
  telegram: string;
  email: string;
  sms: string;
  copy: string;
  copied: string;
  more: string;
  failed: string;
};

/** Indirizzi delle app di messaggi: solo https, mailto e sms, sempre con il testo codificato. */
export function shareTargets(url: string, title: string) {
  const text = `${title} ${url}`;
  return {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(text)}`,
    telegram: `https://t.me/share/url?url=${encodeURIComponent(url)}&text=${encodeURIComponent(title)}`,
    email: `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(text)}`,
    // "sms:?&body=" funziona sia su iPhone sia su Android.
    sms: `sms:?&body=${encodeURIComponent(text)}`,
  };
}

export function ShareLinks({ url, title, labels, testId = "share" }: { url: string; title: string; labels: ShareLabels; testId?: string }) {
  const [svg, setSvg] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [canShare, setCanShare] = useState(false);
  const targets = shareTargets(url, title);

  useEffect(() => {
    let alive = true;
    // La libreria del QR si scarica solo quando serve: la schermata resta leggera.
    void import("qrcode")
      .then((QRCode) => QRCode.toString(url, { type: "svg", margin: 2, errorCorrectionLevel: "M", color: { dark: "#000000", light: "#ffffff" } }))
      .then((result) => {
        if (alive) setSvg(result);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [url]);

  useEffect(() => {
    const timer = setTimeout(() => setCanShare(typeof navigator.share === "function"), 0);
    return () => clearTimeout(timer);
  }, []);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setNote(labels.copied);
    } catch {
      setNote(labels.failed);
    }
  }

  async function more() {
    try {
      await navigator.share({ title, url });
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) setNote(labels.failed);
    }
  }

  return (
    <div className="dt-share" data-testid={testId}>
      <figure className="dt-share-qr" data-testid={`${testId}-qr`}>
        {svg ? <div className="dt-share-qr-img" role="img" aria-label={url} dangerouslySetInnerHTML={{ __html: svg }} /> : <div className="dt-share-qr-img" aria-hidden="true" />}
        <figcaption>{labels.qrHint}</figcaption>
      </figure>
      <p className="dt-share-url" data-testid={`${testId}-url`}>
        {url.replace(/^https?:\/\//, "")}
      </p>
      <div className="dt-share-grid">
        <a href={targets.whatsapp} target="_blank" rel="noopener" className="dt-share-btn" data-testid={`${testId}-whatsapp`}>
          {/* Il logo ufficiale è bianco: sta sul suo cerchio verde, come l'icona dell'app. */}
          <span className="dt-share-wa" aria-hidden="true">
            {/* eslint-disable-next-line @next/next/no-img-element -- logo ufficiale, file statico */}
            <img src="/brand/whatsapp.svg" alt="" width={16} height={16} />
          </span>
          {labels.whatsapp}
        </a>
        <a href={targets.telegram} target="_blank" rel="noopener" className="dt-share-btn" data-testid={`${testId}-telegram`}>
          {/* eslint-disable-next-line @next/next/no-img-element -- logo ufficiale, file statico */}
          <img src="/brand/telegram.svg" alt="" width={24} height={24} />
          {labels.telegram}
        </a>
        <a href={targets.sms} className="dt-share-btn" data-testid={`${testId}-sms`}>
          <Glyph d="M4 5h16v11H8l-4 4z" />
          {labels.sms}
        </a>
        <a href={targets.email} className="dt-share-btn" data-testid={`${testId}-email`}>
          <Glyph d="M3 6h18v12H3zM3 7l9 6 9-6" />
          {labels.email}
        </a>
        <button type="button" onClick={copy} className="dt-share-btn" data-testid={`${testId}-copy`}>
          <Glyph d="M9 9h11v11H9zM5 15H4V4h11v1" />
          {labels.copy}
        </button>
        {canShare ? (
          <button type="button" onClick={more} className="dt-share-btn" data-testid={`${testId}-more`}>
            <Glyph d="M12 3v12M7 8l5-5 5 5M5 14v6h14v-6" />
            {labels.more}
          </button>
        ) : null}
      </div>
      <p role="status" aria-live="polite" className="dt-share-note" data-testid={`${testId}-note`}>
        {note}
      </p>
    </div>
  );
}

function Glyph({ d }: { d: string }) {
  return (
    <svg viewBox="0 0 24 24" width={24} height={24} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}
