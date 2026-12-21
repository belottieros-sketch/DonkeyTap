"use client";

import { startTransition, useEffect, useState } from "react";
import { Download, Share, SquarePlus, Smartphone } from "lucide-react";

import { countAppEvent, INSTALL_READY } from "./app-runtime";

type Labels = Record<"title" | "hint" | "install" | "iosTitle" | "iosStep1" | "iosStep2" | "iosStep3" | "show" | "later", string>;

type Mode = "hidden" | "android" | "ios";

const LATER_KEY = "dt-install-later";
const LATER_DAYS = 7;

function isStandalone(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
}

function isIos(): boolean {
  const ua = navigator.userAgent;
  return /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
}

function postponed(): boolean {
  try {
    const at = Number(localStorage.getItem(LATER_KEY) ?? 0);
    return Date.now() - at < LATER_DAYS * 24 * 60 * 60 * 1000;
  } catch {
    return false;
  }
}

/**
 * «Mettila sulla schermata Home» (W1, W2): su Android il tasto Installa del
 * browser; su iPhone un tasto non può installare, quindi i passaggi illustrati
 * con icone nostre. Sparisce se DonkeyTap è già sulla Home.
 */
export function InstallPrompt({ labels, highlight }: { labels: Labels; highlight: boolean }) {
  const [mode, setMode] = useState<Mode>("hidden");
  const [steps, setSteps] = useState(false);

  useEffect(() => {
    if (isStandalone() || (!highlight && postponed())) return;
    const update = () => {
      if (window.__dtInstall) startTransition(() => setMode("android"));
      else if (isIos()) startTransition(() => setMode("ios"));
    };
    update();
    window.addEventListener(INSTALL_READY, update);
    return () => window.removeEventListener(INSTALL_READY, update);
  }, [highlight]);

  if (mode === "hidden") return null;

  const later = () => {
    try {
      localStorage.setItem(LATER_KEY, String(Date.now()));
    } catch {}
    setMode("hidden");
  };

  return (
    <section className="ed-card" data-testid="install-prompt" data-mode={mode} aria-labelledby="dt-install-title">
      <div className="flex items-start gap-3">
        <Smartphone aria-hidden="true" className="mt-0.5 size-6 shrink-0" />
        <div className="min-w-0">
          <h2 id="dt-install-title" className="font-semibold">
            {mode === "ios" ? labels.iosTitle : labels.title}
          </h2>
          <p className="text-sm text-muted">{labels.hint}</p>
        </div>
      </div>
      {mode === "android" ? (
        <button
          type="button"
          className="ed-button"
          data-testid="install-button"
          onClick={async () => {
            const event = window.__dtInstall;
            if (!event) return;
            await event.prompt();
            const choice = await event.userChoice;
            window.__dtInstall = null;
            if (choice.outcome === "accepted") setMode("hidden");
          }}
        >
          <Download aria-hidden="true" className="size-4" />
          {labels.install}
        </button>
      ) : steps ? (
        <ol className="flex flex-col gap-3" data-testid="ios-steps">
          {[
            [Share, labels.iosStep1],
            [SquarePlus, labels.iosStep2],
            [Smartphone, labels.iosStep3],
          ].map(([Icon, text], index) => {
            const StepIcon = Icon as typeof Share;
            return (
              <li key={index} className="flex items-center gap-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-foreground font-bold text-background">
                  {index + 1}
                </span>
                <StepIcon aria-hidden="true" className="size-5 shrink-0" />
                <span className="min-w-0">{text as string}</span>
              </li>
            );
          })}
        </ol>
      ) : (
        <button
          type="button"
          className="ed-button"
          data-testid="ios-show"
          onClick={() => {
            setSteps(true);
            countAppEvent("ios_guide");
          }}
        >
          {labels.show}
        </button>
      )}
      <button type="button" className="ed-link justify-center text-sm font-semibold" onClick={later} data-testid="install-later">
        {labels.later}
      </button>
    </section>
  );
}
