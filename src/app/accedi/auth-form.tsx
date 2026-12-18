"use client";

import { startTransition, useActionState, useState } from "react";

import { sendCode, verifyCode } from "./actions";

export type AuthLabels = Record<
  | "email" | "sendCode" | "sending" | "newHere" | "inviteCode" | "inviteHint" | "code" | "verify" | "verifying" | "otherEmail",
  string
> & { codeSent: string };

/** Accesso in due passi: email, poi codice di 6 cifre (niente password). */
export function AuthForm({
  labels,
  next,
  team,
  presetEmail,
  presetInvite,
}: {
  labels: AuthLabels;
  next: string;
  team: string;
  presetEmail: string;
  presetInvite: string;
}) {
  const [sendState, send, sending] = useActionState(sendCode, null);
  const [verifyState, verify, verifying] = useActionState(verifyCode, null);
  const [restart, setRestart] = useState(0);
  const [showInvite, setShowInvite] = useState(Boolean(presetInvite));

  const codeStep = sendState?.step === "code" ? sendState : null;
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
        <button type="button" className="ed-button" data-variant="soft" onClick={() => setRestart((n) => n + 1)}>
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
      <label className="ed-field">
        {labels.email}
        <input
          className="ed-input"
          type="email"
          name="email"
          autoComplete="email"
          required
          defaultValue={sendState?.step === "code" ? sendState.email : presetEmail}
          data-testid="email-input"
        />
      </label>
      {team ? null : (
        <label className="ed-check">
          <input type="checkbox" checked={showInvite} onChange={(e) => setShowInvite(e.target.checked)} data-testid="new-here" />
          {labels.newHere}
        </label>
      )}
      {showInvite && !team ? (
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
      {sendState?.step === "email" && sendState.error ? (
        <p className="ed-message" data-kind="error" role="alert" data-testid="form-error">
          {sendState.error}
        </p>
      ) : null}
      <button type="submit" className="ed-button" disabled={sending} aria-busy={sending}>
        {sending ? labels.sending : labels.sendCode}
      </button>
    </form>
  );
}
