"use client";

import { useEffect } from "react";

/*
 * Web app installabile (T5.5, W1): registra il service worker e conserva la
 * richiesta d'installazione del browser (Android), che può arrivare prima che
 * il riquadro «Installa» sia sulla pagina. Nessun dato della persona.
 */

export type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

declare global {
  interface Window {
    __dtInstall?: InstallEvent | null;
  }
}

export const INSTALL_READY = "dt-install-ready";

export function countAppEvent(kind: "install" | "ios_guide") {
  try {
    const body = JSON.stringify({ k: kind });
    if (!navigator.sendBeacon?.("/api/app", new Blob([body], { type: "application/json" }))) {
      void fetch("/api/app", { method: "POST", body, keepalive: true });
    }
  } catch {}
}

export function AppRuntime() {
  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault();
      window.__dtInstall = event as InstallEvent;
      window.dispatchEvent(new Event(INSTALL_READY));
    };
    const onInstalled = () => {
      window.__dtInstall = null;
      countAppEvent("install");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    if ("serviceWorker" in navigator && window.isSecureContext) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then(() => navigator.serviceWorker.ready)
        .then((registration) => {
          // Sulla pagina per entrare l'ospite non è collegato: la sua rubrica esce dalla memoria.
          if (window.location.pathname === "/entra") registration.active?.postMessage({ type: "dt-signed-out" });
        })
        .catch(() => {});
    }
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);
  return null;
}
