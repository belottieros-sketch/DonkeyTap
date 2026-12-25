"use client";

import { useEffect, useSyncExternalStore } from "react";

import { classifyOrigin, type SiteOrigin } from "@/lib/site/origin";

/*
 * Provenienza della visita (fase 5): calcolata una volta all'arrivo e tenuta
 * solo in memoria. Navigando dentro il sito la pagina non si ricarica, quindi
 * resta valida fino alla registrazione; niente cookie, niente localStorage.
 */
let current: SiteOrigin | null = null;

export function ensureOrigin(): SiteOrigin {
  if (!current) {
    current = classifyOrigin({ search: window.location.search, referrer: document.referrer, host: window.location.hostname });
  }
  return current;
}

const noSubscribe = () => () => {};

/** Sul server (e al primo disegno) nessuna provenienza: i campi arrivano nel browser. */
function useOrigin(): SiteOrigin | null {
  return useSyncExternalStore(noSubscribe, ensureOrigin, () => null);
}

/**
 * Campi nascosti src e cmp per i moduli (registrazione, licenza, contatti);
 * nulla se la visita è «diretta» e senza campagna, così gli indirizzi restano puliti.
 */
export function OriginFields() {
  const origin = useOrigin();
  if (!origin) return null;
  return (
    <>
      {origin.source !== "direct" ? <input type="hidden" name="src" value={origin.source} /> : null}
      {origin.campaign ? <input type="hidden" name="cmp" value={origin.campaign} /> : null}
    </>
  );
}

/** Conta la visita della pagina: un segnale anonimo a /api/v, come i tocchi delle schermate. */
export function SiteVisit({ page, lang }: { page: string; lang: string }) {
  useEffect(() => {
    const origin = ensureOrigin();
    const body = JSON.stringify({ p: page, l: lang, s: origin.source, c: origin.campaign });
    try {
      if (!navigator.sendBeacon?.("/api/v", new Blob([body], { type: "application/json" }))) {
        void fetch("/api/v", { method: "POST", body, keepalive: true }).catch(() => {});
      }
    } catch {
      // Solo statistiche: un errore non deve mai toccare la pagina.
    }
  }, [page, lang]);
  return null;
}
