"use client";

import { startTransition, useEffect, useState } from "react";
import { ChevronDown, Download, Share, SquarePlus, Smartphone, X } from "lucide-react";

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
 * Invito a installare (W1, W2), in una riga: su Android il tasto apre la vera
 * installazione del browser; su iPhone nessun sito può avviarla (lo vieta
 * Apple), quindi i passaggi compaiono solo se l'ospite li chiede.
 * Sparisce se DonkeyTap è già installata.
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

  const title = mode === "ios" ? labels.iosTitle : labels.title;

  return (
    <section className="ed-card" data-testid="install-prompt" data-mode={mode} aria-label={title}>
      <div className="flex items-center gap-3">
        <Smartphone aria-hidden="true" className="size-5 shrink-0" />
        <p className="min-w-0 flex-1 text-sm font-semibold">{title}</p>
        {mode === "android" ? (
          <button
            type="button"
            className="ed-button shrink-0"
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
        ) : (
          <button
            type="button"
            className="ed-button shrink-0"
            data-variant="soft"
            data-testid="ios-show"
            aria-expanded={steps}
            aria-controls="dt-ios-steps"
            onClick={() => {
              if (!steps) countAppEvent("ios_guide");
              setSteps(!steps);
            }}
          >
            {labels.show}
            <ChevronDown aria-hidden="true" className={`size-4 transition-transform motion-reduce:transition-none ${steps ? "rotate-180" : ""}`} />
          </button>
        )}
        <button
          type="button"
          className="flex size-11 shrink-0 items-center justify-center rounded-full text-muted"
          onClick={later}
          aria-label={labels.later}
          title={labels.later}
          data-testid="install-later"
        >
          <X aria-hidden="true" className="size-5" />
        </button>
      </div>
      {mode === "ios" && steps ? (
        <div id="dt-ios-steps" className="flex flex-col gap-3">
          <p className="text-sm text-muted">{labels.hint}</p>
          <ol className="flex flex-col gap-3" data-testid="ios-steps">
            {[
              [Share, labels.iosStep1],
              [SquarePlus, labels.iosStep2],
              [Smartphone, labels.iosStep3],
            ].map(([Icon, text], index) => {
              const StepIcon = Icon as typeof Share;
              return (
                <li key={index} className="flex items-center gap-3 text-sm">
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-foreground text-xs font-bold text-background">
                    {index + 1}
                  </span>
                  <StepIcon aria-hidden="true" className="size-4 shrink-0" />
                  <span className="min-w-0">{text as string}</span>
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}
    </section>
  );
}
