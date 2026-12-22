"use client";

import { startTransition, useActionState, useEffect, useRef, type ReactNode } from "react";

import { CopyText } from "@/components/editor/copy-text";

import type { GiftState } from "../partner-actions";

/**
 * Crea una bozza regalo o un codice nuovo e mostra il codice una sola volta,
 * con il link per il titolare (/riscatta/{codice}).
 */
export function GiftCodeForm({
  action,
  children,
  labels,
  variant,
  testId,
}: {
  action: (state: GiftState, form: FormData) => Promise<GiftState>;
  children?: ReactNode;
  labels: { submit: string; pending: string; code: string; once: string; link: string; copy: string; copied: string; share: string };
  variant?: "soft";
  testId?: string;
}) {
  const [state, dispatch, pending] = useActionState(action, null);
  const formRef = useRef<HTMLFormElement>(null);
  // Bozza creata: il nome si svuota, così un secondo tocco non ne crea un'altra uguale.
  useEffect(() => {
    if (state?.code) formRef.current?.reset();
  }, [state]);
  const link = state?.code ? `${window.location.origin}/riscatta/${state.code}` : null;
  return (
    <form
      ref={formRef}
      className="flex flex-col gap-3"
      data-testid={testId}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => dispatch(data));
      }}
    >
      {children}
      {state?.error ? (
        <p className="ed-message" data-kind="error" role="alert">
          {state.error}
        </p>
      ) : null}
      {state?.code && link ? (
        <div className="ed-message flex flex-col gap-3" data-kind="ok" role="status">
          {state.ok ? <p>{state.ok}</p> : null}
          <p className="font-semibold">{labels.code}</p>
          <CopyText value={state.code} labels={labels} testId="gift-code" />
          <p className="text-sm">{labels.once}</p>
          <p className="font-semibold">{labels.link}</p>
          <CopyText value={link} labels={labels} share testId="gift-link" />
        </div>
      ) : null}
      <button type="submit" className="ed-button" data-variant={variant} disabled={pending} aria-busy={pending}>
        {pending ? labels.pending : labels.submit}
      </button>
    </form>
  );
}
