"use client";

import { usePathname } from "next/navigation";
import { Suspense, useEffect } from "react";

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

/**
 * Chiede al service worker di tenere per quando manca la rete la pagina
 * aperta e, nella rubrica, le pagine salvate (W1): dentro l'app si naviga
 * senza ricaricare, quindi il service worker non le vedrebbe passare.
 */
function warmOffline(pathname: string) {
  if (!("serviceWorker" in navigator) || !window.isSecureContext || pathname === "/entra") return;
  void navigator.serviceWorker.ready
    .then((registration) => {
      const pages = [pathname];
      if (pathname === "/rubrica") {
        document.querySelectorAll<HTMLAnchorElement>("a[data-dt-screen]").forEach((a) => pages.push(new URL(a.href).pathname));
      }
      const assets = performance
        .getEntriesByType("resource")
        .map((entry) => new URL(entry.name))
        .filter((url) => url.origin === window.location.origin)
        .map((url) => url.pathname);
      // Durante un aggiornamento il nuovo service worker può non essere ancora
      // quello attivo: si riprova quando prende il controllo (controllerchange).
      (navigator.serviceWorker.controller ?? registration.active)?.postMessage({ type: "dt-warm", pages, assets });
    })
    .catch(() => {});
}

function OfflineWarm() {
  const pathname = usePathname();
  useEffect(() => {
    // Dopo il disegno della pagina, così i suoi collegamenti ci sono già.
    const timer = window.setTimeout(() => warmOffline(pathname), 800);
    const onChange = () => warmOffline(window.location.pathname);
    navigator.serviceWorker?.addEventListener("controllerchange", onChange);
    return () => {
      window.clearTimeout(timer);
      navigator.serviceWorker?.removeEventListener("controllerchange", onChange);
    };
  }, [pathname]);
  return null;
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
  // usePathname va dentro Suspense (cacheComponents).
  return (
    <Suspense fallback={null}>
      <OfflineWarm />
    </Suspense>
  );
}
