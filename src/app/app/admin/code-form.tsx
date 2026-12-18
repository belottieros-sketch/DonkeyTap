"use client";

import { startTransition, useActionState } from "react";

import type { CodeState } from "../actions";

export function CodeForm({
  action,
  labels,
}: {
  action: (state: CodeState, form: FormData) => Promise<CodeState>;
  labels: { note: string; uses: string; days: string; create: string; pending: string; newCode: string };
}) {
  const [state, dispatch, pending] = useActionState(action, null);
  return (
    <form
      className="flex flex-col gap-3"
      data-testid="code-form-admin"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        startTransition(() => dispatch(data));
      }}
    >
      <label className="ed-field">
        {labels.note}
        <input className="ed-input" name="note" maxLength={200} />
      </label>
      <div className="grid grid-cols-2 gap-2">
        <label className="ed-field">
          {labels.uses}
          <input className="ed-input" name="uses" type="number" min={1} max={1000} defaultValue={1} required />
        </label>
        <label className="ed-field">
          {labels.days}
          <input className="ed-input" name="days" type="number" min={1} max={3650} />
        </label>
      </div>
      {state?.error ? (
        <p className="ed-message" data-kind="error" role="alert">
          {state.error}
        </p>
      ) : null}
      {state?.code ? (
        <p className="ed-message" data-kind="ok" role="status">
          {labels.newCode}: <strong className="font-mono text-lg tracking-wider" data-testid="new-code">{state.code}</strong>
        </p>
      ) : null}
      <button type="submit" className="ed-button" disabled={pending} aria-busy={pending}>
        {pending ? labels.pending : labels.create}
      </button>
    </form>
  );
}
