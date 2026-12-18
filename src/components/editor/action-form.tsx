"use client";

import { startTransition, useActionState, type ReactNode } from "react";

/** Risultato di un'azione dell'editor: messaggio d'errore o di conferma. */
export type ActionState = { error?: string; ok?: string } | null;

/**
 * Modulo dell'editor collegato a una Server Action. Invia con JavaScript
 * (senza azzerare i campi se c'è un errore) e mostra il messaggio
 * restituito. I campi arrivano già pronti dal server come children.
 */
export function ActionForm({
  action,
  submitLabel,
  pendingLabel,
  children,
  variant,
  testId,
  className,
}: {
  action: (state: ActionState, form: FormData) => Promise<ActionState>;
  submitLabel: string;
  pendingLabel: string;
  children?: ReactNode;
  variant?: "soft" | "danger";
  testId?: string;
  className?: string;
}) {
  const [state, dispatch, pending] = useActionState(action, null);
  return (
    <form
      className={className ?? "flex flex-col gap-3"}
      data-testid={testId}
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => dispatch(data));
      }}
    >
      {children}
      {state?.error ? (
        <p className="ed-message" data-kind="error" role="alert" data-testid="form-error">
          {state.error}
        </p>
      ) : null}
      {state?.ok && !pending ? (
        <p className="ed-message" data-kind="ok" role="status" data-testid="form-ok">
          {state.ok}
        </p>
      ) : null}
      <button type="submit" className="ed-button" data-variant={variant} disabled={pending} aria-busy={pending}>
        {pending ? pendingLabel : submitLabel}
      </button>
    </form>
  );
}
