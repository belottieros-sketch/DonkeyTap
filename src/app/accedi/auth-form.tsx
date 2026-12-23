"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";

import { Turnstile } from "@/components/turnstile";

import { sendCode, verifyCode } from "./actions";

export type AuthLabels = Record<
  | "email" | "sendCode" | "sending" | "newHere" | "inviteCode" | "inviteHint" | "code" | "verify" | "verifying" | "otherEmail" | "haveCode",
  string
> & { codeSent: string };

/**
 * Il passo "codice" resta in sessionStorage per un'ora: se il telefono ricarica
 * la pagina mentre si legge l'email, si riprende da lì senza chiedere un altro codice.
 */
const PENDING_KEY = "dt_pending_code";
type Pending = { email: string; next: string; at: number };

function readPending(): Pending | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(PENDING_KEY) ?? "null") as Pending | null;
    return value && Date.now() - value.at < 60 * 60 * 1000 ? value : null;
  } catch {
    return null;
  }
}

function writePending(value: Pending | null) {
  try {
    if (value) sessionStorage.setItem(PENDING_KEY, JSON.stringify(value));
    else sessionStorage.removeItem(PENDING_KEY);
  } catch {}
}

/** Accesso in due passi: email, poi codice di 6 cifre (niente password). */
export function AuthForm({
  labels,
  next,
  team,
  presetEmail,
  presetInvite,
  guest = false,
  open,
}: {
  labels: AuthLabels;
  next: string;
  team: string;
  presetEmail: string;
  presetInvite: string;
  /** Ospite (T5.5): si registra senza invito, testi nella lingua del visitatore. */
  guest?: boolean;
  /** Registrazione libera: niente invito, ma la verifica di Turnstile (testi nella lingua del visitatore). */
  open?: { siteKey: string; language: string };
}) {
  const [sendState, send, sending] = useActionState(sendCode, null);
  const [verifyState, verify, verifying] = useActionState(verifyCode, null);
  const [restart, setRestart] = useState(0);
  const [showInvite, setShowInvite] = useState(Boolean(presetInvite));
  const [pending, setPending] = useState<{ email: string; next: string } | null>(null);
  const emailInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const saved = readPending();
    if (saved) startTransition(() => setPending({ email: saved.email, next: saved.next }));
  }, []);

  useEffect(() => {
    if (sendState?.step === "code") writePending({ email: sendState.email, next: sendState.next, at: Date.now() });
  }, [sendState]);

  const codeStep = sendState?.step === "code" ? sendState : pending;
  const codeError =
    verifyState?.step === "code" && codeStep && verifyState.email === codeStep.email ? verifyState.error : undefined;
  const onCode = codeStep !== null && restart === 0;

  if (onCode) {
    return (
      <form
        key="code"
        className="flex flex-col gap-3"
        data-testid="code-form"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          startTransition(() => verify(data));
        }}
      >
        <p className="ed-message" role="status">
          {labels.codeSent.replace("{email}", codeStep.email)}
        </p>
        <input type="hidden" name="email" value={codeStep.email} />
        <input type="hidden" name="next" value={codeStep.next} />
        {guest ? <input type="hidden" name="guest" value="1" /> : null}
        {open ? <input type="hidden" name="open" value="1" /> : null}
        <label className="ed-field">
          {labels.code}
          <input
            className="ed-input text-center text-2xl tracking-[0.4em]"
            name="code"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]{6,7}"
            maxLength={7}
            required
            autoFocus
            data-testid="code-input"
          />
        </label>
        {codeError ? (
          <p className="ed-message" data-kind="error" role="alert" data-testid="form-error">
            {codeError}
          </p>
        ) : null}
        <button type="submit" className="ed-button" disabled={verifying} aria-busy={verifying}>
          {verifying ? labels.verifying : labels.verify}
        </button>
        <button
          type="button"
          className="ed-button"
          data-variant="soft"
          onClick={() => {
            writePending(null);
            setPending(null);
            setRestart((n) => n + 1);
          }}
        >
          {labels.otherEmail}
        </button>
      </form>
    );
  }

  return (
    <form
      key={`email-${restart}`}
      className="flex flex-col gap-3"
      data-testid="email-form"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setRestart(0);
        startTransition(() => send(data));
      }}
    >
      <input type="hidden" name="next" value={next} />
      <input type="hidden" name="team" value={team} />
      {guest ? <input type="hidden" name="guest" value="1" /> : null}
      {open ? <input type="hidden" name="open" value="1" /> : null}
      <label className="ed-field">
        {labels.email}
        <input
          className="ed-input"
          type="email"
          name="email"
          autoComplete="email"
          required
          defaultValue={sendState?.step === "code" ? sendState.email : presetEmail}
          ref={emailInput}
          data-testid="email-input"
        />
      </label>
      {team || guest || open ? null : (
        <label className="ed-check">
          <input type="checkbox" checked={showInvite} onChange={(e) => setShowInvite(e.target.checked)} data-testid="new-here" />
          {labels.newHere}
        </label>
      )}
      {showInvite && !team && !guest && !open ? (
        <label className="ed-field">
          {labels.inviteCode}
          <input
            className="ed-input uppercase"
            name="invite"
            autoComplete="off"
            autoCapitalize="characters"
            defaultValue={presetInvite}
            required
            data-testid="invite-input"
          />
          <span className="ed-hint">{labels.inviteHint}</span>
        </label>
      ) : null}
      {open ? (
        // Un gettone nuovo dopo ogni invio: Cloudflare ne accetta uno solo.
        <Turnstile key={`ts-${restart}-${sendState?.step === "email" ? (sendState.error ?? "") : ""}`} siteKey={open.siteKey} language={open.language} />
      ) : null}
      {sendState?.step === "email" && sendState.error ? (
        <p className="ed-message" data-kind="error" role="alert" data-testid="form-error">
          {sendState.error}
        </p>
      ) : null}
      <button type="submit" className="ed-button" disabled={sending} aria-busy={sending}>
        {sending ? labels.sending : labels.sendCode}
      </button>
      <button
        type="button"
        className="ed-link justify-center text-sm font-semibold"
        data-testid="have-code"
        onClick={() => {
          const input = emailInput.current;
          if (!input || !input.checkValidity()) {
            input?.reportValidity();
            return;
          }
          const email = input.value.trim().toLowerCase();
          setRestart(0);
          setPending({ email, next });
          writePending({ email, next, at: Date.now() });
        }}
      >
        {labels.haveCode}
      </button>
    </form>
  );
}
