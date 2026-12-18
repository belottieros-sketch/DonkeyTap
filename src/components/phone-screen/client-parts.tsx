"use client";

import { Share2, WifiOff } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";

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
  labels,
}: {
  title: string;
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
      <button type="button" onClick={share} className="dt-action" data-testid="action-share">
        <Share2 aria-hidden="true" className="size-6" />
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
