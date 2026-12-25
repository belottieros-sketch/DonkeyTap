"use client";

import { startTransition, useActionState } from "react";

import { submitForm, type FormState } from "@/app/form-actions";
import { Turnstile } from "@/components/turnstile";
import type { FieldType } from "@/lib/tiles/form";

/** Domanda già nella lingua del visitatore. */
export type FormViewField = { id: string; type: FieldType; label: string; lang: string; required: boolean; options: string[] };

export type FormViewLabels = {
  optional: string;
  choose: string;
  consent: string;
  privacy: string;
  copy: string;
  submit: string;
  sending: string;
  doneTitle: string;
  doneText: string;
  errRequired: string;
  errInvalid: string;
  errConsent: string;
  preview: string;
  previewOpen: string;
  unavailable: string;
};

/**
 * Icona Modulo: domande, consenso, copia per email e Turnstile. Nell'anteprima
 * dell'editor i campi si vedono ma il modulo non si invia.
 */
export function FormView({
  slug,
  tileId,
  lang,
  intro,
  fields,
  hasEmail,
  thanks,
  siteKey,
  preview,
  privacyHref,
  labels,
}: {
  slug: string;
  tileId: string;
  lang: string;
  intro: string | null;
  fields: FormViewField[];
  hasEmail: boolean;
  thanks: string | null;
  siteKey: string | null;
  preview: boolean;
  privacyHref: string;
  labels: FormViewLabels;
}) {
  const [state, dispatch, pending] = useActionState<FormState, FormData>(submitForm.bind(null, slug, tileId, lang), null);

  if (state?.done) {
    return (
      <div className="dt-card flex flex-col gap-1 p-4" role="status" data-testid="form-done">
        <h2 className="text-lg font-semibold">{labels.doneTitle}</h2>
        <p className="dt-break whitespace-pre-line">{thanks ?? labels.doneText}</p>
      </div>
    );
  }

  const fieldError = (id: string) => state?.fields?.[id];
  const errorText = (id: string) => (fieldError(id) === "required" ? labels.errRequired : labels.errInvalid);
  const aria = (id: string) => (fieldError(id) ? { "aria-invalid": true as const, "aria-describedby": `form-${id}-error` } : {});
  const disabled = preview || !siteKey;

  return (
    <form
      className="flex flex-col gap-4"
      data-testid="form-view"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (disabled) return;
        const data = new FormData(event.currentTarget);
        startTransition(() => dispatch(data));
      }}
    >
      {intro ? <p className="dt-card dt-break whitespace-pre-line p-4 leading-relaxed">{intro}</p> : null}
      {fields.map((f) => {
        const name = `f_${f.id}`;
        const title = (
          <span lang={f.lang !== lang ? f.lang : undefined}>
            {f.label}
            {f.required ? null : <span className="font-normal text-[var(--dt-muted)]"> ({labels.optional})</span>}
          </span>
        );
        const error = fieldError(f.id) ? (
          <span className="dt-form-error" id={`form-${f.id}-error`} data-testid={`form-error-${f.id}`}>
            {errorText(f.id)}
          </span>
        ) : null;
        if (f.type === "checkbox") {
          return (
            <div key={f.id} className="flex flex-col gap-1">
              <label className="flex min-h-11 items-center gap-3 text-sm font-medium">
                <input type="checkbox" name={name} className="size-5" {...aria(f.id)} data-testid={`form-field-${f.id}`} />
                {title}
              </label>
              {error}
            </div>
          );
        }
        return (
          <label key={f.id} className="flex flex-col gap-1 text-sm font-medium">
            {title}
            {f.type === "textarea" ? (
              <textarea name={name} rows={4} maxLength={2000} className="dt-form-input" {...aria(f.id)} data-testid={`form-field-${f.id}`} />
            ) : f.type === "choice" ? (
              <select name={name} defaultValue="" className="dt-form-input" {...aria(f.id)} data-testid={`form-field-${f.id}`}>
                <option value="">{labels.choose}</option>
                {f.options.map((option, i) => (
                  <option key={i} value={String(i)}>
                    {option}
                  </option>
                ))}
              </select>
            ) : (
              <input name={name} className="dt-form-input" {...inputProps(f.type)} {...aria(f.id)} data-testid={`form-field-${f.id}`} />
            )}
            {error}
          </label>
        );
      })}
      {hasEmail ? (
        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input type="checkbox" name="copy" className="size-5" data-testid="form-copy" />
          {labels.copy}
        </label>
      ) : null}
      <div className="flex flex-col gap-1">
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" name="consent" className="mt-0.5 size-5 shrink-0" {...aria("consent")} data-testid="form-consent" />
          <span>
            {labels.consent}{" "}
            <a href={privacyHref} target="_blank" rel="noopener" className="underline">
              {labels.privacy}
            </a>
          </span>
        </label>
        {fieldError("consent") ? (
          <span className="dt-form-error" id="form-consent-error" data-testid="form-error-consent">
            {labels.errConsent}
          </span>
        ) : null}
      </div>
      {siteKey && !preview ? <Turnstile siteKey={siteKey} language={lang} /> : null}
      {state?.error ? (
        <p className="dt-form-error" role="alert" data-testid="form-error">
          {state.error}
        </p>
      ) : null}
      {preview || !siteKey ? (
        <p className="text-center text-sm text-[var(--dt-muted)]" data-testid="form-preview-note">
          {preview ? labels.preview : labels.unavailable}
          {preview ? (
            <>
              {" "}
              <a href={`/${slug}/i/${tileId}`} target="_blank" rel="noopener" className="font-semibold underline" data-testid="form-preview-open">
                {labels.previewOpen}
              </a>
            </>
          ) : null}
        </p>
      ) : null}
      <button type="submit" className="dt-button" disabled={pending || disabled} aria-busy={pending} data-testid="form-submit">
        {pending ? labels.sending : labels.submit}
      </button>
    </form>
  );
}

function inputProps(type: FieldType): Record<string, string | number> {
  switch (type) {
    case "email":
      return { type: "email", autoComplete: "email", inputMode: "email", maxLength: 254 };
    case "phone":
      return { type: "tel", autoComplete: "tel", inputMode: "tel", maxLength: 25 };
    case "date":
      return { type: "date" };
    case "time":
      return { type: "time" };
    case "number":
      return { type: "number", inputMode: "numeric", min: 0, max: 99999 };
    default:
      return { type: "text", maxLength: 200, ...(type === "text" ? {} : {}) };
  }
}
