"use client";

import { startTransition, useActionState, useState } from "react";

import type { InviteState } from "../actions";

/** Invito di un collaboratore: crea il link e lo fa copiare per mandarlo. */
export function InviteForm({
  action,
  labels,
}: {
  action: (state: InviteState, form: FormData) => Promise<InviteState>;
  labels: { email: string; create: string; pending: string; linkText: string; copy: string; copied: string };
}) {
  const [state, dispatch, pending] = useActionState(action, null);
  const [copied, setCopied] = useState(false);
  const link = state?.link ? `${window.location.origin}${state.link}` : null;
  return (
    <form
      className="flex flex-col gap-3"
      data-testid="invite-form"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setCopied(false);
        startTransition(() => dispatch(data));
      }}
    >
      <label className="ed-field">
        {labels.email}
        <input className="ed-input" type="email" name="email" required autoComplete="off" data-testid="invite-email" />
      </label>
      {state?.error ? (
        <p className="ed-message" data-kind="error" role="alert">
          {state.error}
        </p>
      ) : null}
      {link ? (
        <div className="ed-message flex flex-col gap-2" role="status">
          <p>{labels.linkText.replace("{email}", state?.email ?? "")}</p>
          <code className="break-all text-sm" data-testid="invite-link">
            {link}
          </code>
          <button
            type="button"
            className="ed-button"
            data-variant="soft"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? labels.copied : labels.copy}
          </button>
        </div>
      ) : null}
      <button type="submit" className="ed-button" disabled={pending} aria-busy={pending}>
        {pending ? labels.pending : labels.create}
      </button>
    </form>
  );
}
