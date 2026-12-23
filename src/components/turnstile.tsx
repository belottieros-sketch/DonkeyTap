"use client";

import { useEffect, useRef, useState } from "react";

type TurnstileApi = {
  render: (el: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

const SRC = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

function loadScript(): Promise<TurnstileApi> {
  if (window.turnstile) return Promise.resolve(window.turnstile);
  return new Promise((resolve, reject) => {
    let script = document.querySelector<HTMLScriptElement>(`script[src="${SRC}"]`);
    if (!script) {
      script = document.createElement("script");
      script.src = SRC;
      script.async = true;
      document.head.appendChild(script);
    }
    script.addEventListener("load", () => (window.turnstile ? resolve(window.turnstile) : reject(new Error("turnstile"))));
    script.addEventListener("error", () => reject(new Error("turnstile")));
  });
}

/**
 * Verifica "non sono un robot" di Cloudflare Turnstile (registrazione libera).
 * Di solito non chiede nulla; il gettone finisce nel campo nascosto "turnstile"
 * del modulo e il server lo controlla con Cloudflare. Per un gettone nuovo
 * (dopo un invio) basta cambiare la `key` del componente.
 */
export function Turnstile({ siteKey, language }: { siteKey: string; language: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [token, setToken] = useState("");

  useEffect(() => {
    let id: string | undefined;
    let api: TurnstileApi | undefined;
    let alive = true;
    loadScript()
      .then((loaded) => {
        if (!alive || !box.current) return;
        api = loaded;
        id = loaded.render(box.current, {
          sitekey: siteKey,
          language,
          size: "flexible",
          callback: (value: string) => setToken(value),
          "expired-callback": () => setToken(""),
          "error-callback": () => setToken(""),
        });
      })
      .catch(() => setToken(""));
    return () => {
      alive = false;
      if (api && id) api.remove(id);
    };
  }, [siteKey, language]);

  return (
    <>
      <div ref={box} className="min-h-[65px]" data-testid="turnstile" />
      <input type="hidden" name="turnstile" value={token} />
    </>
  );
}
