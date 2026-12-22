"use client";

import { startTransition, useActionState } from "react";

import type { MfaState } from "./actions";

type Labels = { start: string; scan: string; enterCode: string; code: string; verify: string; pending: string };

/**
 * Attivazione (QR e chiave) o verifica del codice dell'app di autenticazione.
 * `factorId` presente = fattore già attivo: si chiede solo il codice.
 */
export function MfaForm({
  enroll,
  verify,
  factorId,
  next,
  labels,
}: {
  enroll: (state: MfaState) => Promise<MfaState>;
  verify: (state: MfaState, form: FormData) => Promise<MfaState>;
  factorId: string | null;
  next: string;
  labels: Labels;
}) {
  const [enrolled, startEnroll, enrolling] = useActionState(enroll, null);
  const [verified, sendCode, verifying] = useActionState(verify, null);
  const factor = factorId ?? enrolled?.factorId ?? null;
  const error = verified?.error ?? enrolled?.error;

  if (!factor) {
    return (
      <div className="flex flex-col gap-3">
        {error ? (
          <p className="ed-message" data-kind="error" role="alert">
            {error}
          </p>
        ) : null}
        <button
          type="button"
          className="ed-button"
          disabled={enrolling}
          aria-busy={enrolling}
          data-testid="mfa-start"
          onClick={() => startTransition(() => startEnroll())}
        >
          {enrolling ? labels.pending : labels.start}
        </button>
      </div>
    );
  }

  return (
    <form
      className="flex flex-col gap-3"
      data-testid="mfa-form"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => sendCode(data));
      }}
    >
      {enrolled?.qr ? (
        <>
          <p>{labels.scan}</p>
          {/* QR in SVG (data URI) creato da Supabase Auth. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={enrolled.qr} alt="" className="mx-auto size-48 rounded-xl bg-white p-2" />
          <code className="rounded-xl bg-surface px-3 py-2 text-center break-all" data-testid="mfa-secret">
            {enrolled.secret}
          </code>
        </>
      ) : null}
      <p>{labels.enterCode}</p>
      <input type="hidden" name="factor" value={factor} />
      <input type="hidden" name="next" value={next} />
      <label className="ed-field">
        {labels.code}
        <input
          className="ed-input text-center text-2xl tracking-[0.3em]"
          name="code"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          data-testid="mfa-code"
        />
      </label>
      {error ? (
        <p className="ed-message" data-kind="error" role="alert" data-testid="mfa-error">
          {error}
        </p>
      ) : null}
      <button type="submit" className="ed-button" disabled={verifying} aria-busy={verifying}>
        {verifying ? labels.pending : labels.verify}
      </button>
    </form>
  );
}
