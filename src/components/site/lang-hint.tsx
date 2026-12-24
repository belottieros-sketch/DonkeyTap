"use client";

import { useState, useSyncExternalStore } from "react";

import type { SiteLang } from "@/lib/site/routes";

type Hint = { href: string; hint: string; open: string; close: string };

const KEY = "dt_site_lang_hint";
const noop = () => () => {};

/** Prima lingua del sito tra quelle del browser (null se nessuna). */
function browserLang(langs: readonly string[], known: readonly string[]): string | null {
  for (const tag of langs) {
    const code = tag.toLowerCase().split("-")[0] ?? "";
    if (known.includes(code)) return code;
  }
  return null;
}

/**
 * Suggerimento della lingua (fase 4, docs/BRIEF-SITO.md: mai un reindirizzamento
 * forzato). Se il browser preferisce un'altra lingua del sito, una riga la
 * propone, scritta in quella lingua; chi la chiude non la rivede.
 */
export function LangHint({ lang, hints }: { lang: SiteLang; hints: Record<SiteLang, Hint> }) {
  const [closed, setClosed] = useState(false);
  const suggested = useSyncExternalStore(
    noop,
    () => {
      try {
        if (localStorage.getItem(KEY)) return null;
      } catch {
        // Memoria del browser non disponibile: il suggerimento resta.
      }
      return browserLang(navigator.languages ?? [navigator.language], Object.keys(hints));
    },
    () => null,
  ) as SiteLang | null;

  if (closed || !suggested || suggested === lang) return null;
  const hint = hints[suggested];
  const close = () => {
    setClosed(true);
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      // Senza memoria si chiude solo per questa pagina.
    }
  };
  return (
    <aside className="site-lang-hint" lang={suggested} data-testid="site-lang-hint">
      <p>{hint.hint}</p>
      <a href={hint.href} hrefLang={suggested} className="site-lang-hint-open" onClick={close}>
        {hint.open}
      </a>
      <button type="button" onClick={close} aria-label={hint.close} className="site-lang-hint-close">
        ×
      </button>
    </aside>
  );
}
