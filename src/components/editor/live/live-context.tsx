"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

import type { DraftSource } from "@/lib/editor/draft";

/*
 * Anteprima dal vivo (docs/PIANO-WEB.md): i moduli dell'editor mandano qui i
 * campi non ancora salvati; il telefono a destra (live-phone.tsx) li mostra.
 */

type Draft = { source: DraftSource; form: FormData; at: number } | null;

const LiveContext = createContext<{ draft: Draft; setDraft: (draft: Draft) => void }>({
  draft: null,
  setDraft: () => {},
});

export function LiveProvider({ children }: { children: ReactNode }) {
  const [draft, setDraft] = useState<Draft>(null);
  const value = useMemo(() => ({ draft, setDraft }), [draft]);
  return <LiveContext.Provider value={value}>{children}</LiveContext.Provider>;
}

export function useLiveDraft() {
  return useContext(LiveContext).draft;
}

/**
 * Avvolge un modulo dell'editor: a ogni carattere o scelta manda i campi al
 * telefono dell'anteprima. Non cambia il modulo né il suo salvataggio.
 */
export function DraftSourceArea({ source, children }: { source: DraftSource; children: ReactNode }) {
  const { setDraft } = useContext(LiveContext);
  const key = JSON.stringify(source);
  const publish = useCallback(
    (target: EventTarget) => {
      const form = target instanceof Element ? target.closest("form") : null;
      if (form) setDraft({ source: JSON.parse(key) as DraftSource, form: new FormData(form), at: Date.now() });
    },
    [key, setDraft],
  );
  // Uscendo dalla pagina il telefono torna alla schermata salvata.
  useEffect(() => () => setDraft(null), [key, setDraft]);
  return (
    <div onInput={(e) => publish(e.target)} onChange={(e) => publish(e.target)} className="contents">
      {children}
    </div>
  );
}
