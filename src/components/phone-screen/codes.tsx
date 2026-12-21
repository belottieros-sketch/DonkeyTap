"use client";

import { KeyRound, Lock } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useState, type FormEvent, type ReactNode } from "react";

import { CopyButton } from "./client-parts";

/*
 * Codici protetti dal PIN (C4). Con il PIN la pagina pubblica arriva senza
 * password del Wi-Fi e senza codici: l'ospite scrive il PIN, /api/pin chiede
 * a reveal_codes() i valori e questo contesto li mostra. Il PIN resta nel
 * telefono dell'ospite (localStorage) per non riscriverlo a ogni visita.
 */

export type Secrets = Record<string, { password?: string; blocks?: Record<string, string[]> }>;

type State = { secrets: Secrets | null; unlock: (pin: string, remember: boolean) => Promise<UnlockResult> };
type UnlockResult = "ok" | "wrong" | "wait" | "error";

const CodesContext = createContext<State | null>(null);
const storageKey = (slug: string) => `dt-pin:${slug}`;

async function requestSecrets(slug: string, pin: string): Promise<{ status: UnlockResult; secrets?: Secrets }> {
  try {
    const response = await fetch("/api/pin", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ s: slug, p: pin }),
    });
    if (!response.ok) return { status: response.status === 429 ? "wait" : "error" };
    const data = (await response.json()) as { status?: string; secrets?: Secrets };
    if (data.status === "ok") return { status: "ok", secrets: data.secrets ?? {} };
    if (data.status === "wrong" || data.status === "wait") return { status: data.status };
    return { status: "error" };
  } catch {
    return { status: "error" };
  }
}

export function CodesProvider({ slug, children }: { slug: string; children: ReactNode }) {
  const [secrets, setSecrets] = useState<Secrets | null>(null);

  const unlock = useCallback(
    async (pin: string, remember: boolean): Promise<UnlockResult> => {
      const result = await requestSecrets(slug, pin);
      if (result.status === "ok") {
        setSecrets(result.secrets ?? {});
        if (remember) {
          try {
            localStorage.setItem(storageKey(slug), pin);
          } catch {
            // Senza memoria del telefono l'ospite riscriverà il PIN.
          }
        }
      } else if (result.status === "wrong") {
        try {
          localStorage.removeItem(storageKey(slug));
        } catch {}
      }
      return result.status;
    },
    [slug],
  );

  // PIN già scritto in una visita precedente.
  useEffect(() => {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(storageKey(slug));
    } catch {}
    if (!saved) return;
    let active = true;
    void requestSecrets(slug, saved).then((result) => {
      if (!active) return;
      if (result.status === "ok") setSecrets(result.secrets ?? {});
      else if (result.status === "wrong") {
        try {
          localStorage.removeItem(storageKey(slug));
        } catch {}
      }
    });
    return () => {
      active = false;
    };
  }, [slug]);

  return <CodesContext.Provider value={{ secrets, unlock }}>{children}</CodesContext.Provider>;
}

type Where = { tileId: string; block?: number; index?: number };

function useSecret(value: string, where: Where): string | null {
  const state = useContext(CodesContext);
  if (value) return value;
  if (!state) return value;
  const entry = state.secrets?.[where.tileId];
  if (!entry) return null;
  if (where.block === undefined) return entry.password ?? null;
  return entry.blocks?.[String(where.block)]?.[where.index ?? 0] ?? null;
}

/** Valore di un codice o della password: "••••" finché l'ospite non scrive il PIN. */
export function SecretText({ value, testId, ...where }: Where & { value: string; testId?: string }) {
  const shown = useSecret(value, where);
  return shown === null ? (
    <span className="inline-flex items-center gap-1 text-[var(--dt-muted)]" data-testid={testId} data-locked="">
      <Lock aria-hidden="true" className="size-3.5" />
      <span aria-hidden="true">••••</span>
    </span>
  ) : (
    <span className="dt-break" data-testid={testId}>
      {shown}
    </span>
  );
}

/** Tasto Copia, solo quando il valore è visibile. */
export function SecretCopy({
  value,
  labels,
  icon,
  testId,
  compact,
  ...where
}: Where & { value: string; labels: { copy: string; copied: string; failed: string }; icon: ReactNode; testId: string; compact?: boolean }) {
  const shown = useSecret(value, where);
  if (shown === null) return null;
  return <CopyButton value={shown} icon={icon} labels={labels} testId={testId} compact={compact} />;
}

/** Riquadro "Scrivi il PIN": sparisce quando i codici sono sbloccati. */
export function PinGate({
  labels,
}: {
  labels: { title: string; hint: string; pin: string; submit: string; wrong: string; wait: string; error: string; remember: string };
}) {
  const state = useContext(CodesContext);
  const [pin, setPin] = useState("");
  const [remember, setRemember] = useState(true);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  if (!state || state.secrets) return null;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!state || busy) return;
    setBusy(true);
    const result = await state.unlock(pin, remember);
    setBusy(false);
    if (result === "ok") return;
    setMessage(result === "wrong" ? labels.wrong : result === "wait" ? labels.wait : labels.error);
    if (result === "wrong") setPin("");
  }

  return (
    <form onSubmit={submit} className="dt-card flex flex-col gap-3 p-4" data-testid="pin-gate">
      <div className="flex items-start gap-3">
        <span className="dt-block-contact-icon">
          <KeyRound aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0">
          <h2 className="dt-break font-semibold">{labels.title}</h2>
          <p className="dt-break text-sm text-[var(--dt-muted)]">{labels.hint}</p>
        </div>
      </div>
      <label className="flex flex-col gap-1 text-sm font-medium">
        {labels.pin}
        <input
          value={pin}
          onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{4,6}"
          minLength={4}
          maxLength={6}
          required
          className="dt-pin-input"
          data-testid="pin-input"
        />
      </label>
      <label className="flex min-h-11 items-center gap-2 text-sm">
        <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="size-5" />
        {labels.remember}
      </label>
      <button type="submit" className="dt-button" disabled={busy || pin.length < 4} data-testid="pin-submit">
        {labels.submit}
      </button>
      <p role="status" aria-live="polite" className={message ? "text-sm font-medium text-[var(--dt-closed)]" : "sr-only"} data-testid="pin-message">
        {message}
      </p>
    </form>
  );
}
