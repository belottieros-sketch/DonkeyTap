"use client";

import { startTransition, useActionState, useMemo } from "react";

import { submitLicence, type LicenceState } from "@/app/licence-actions";
import { OriginFields } from "@/components/site/origin";
import { Turnstile } from "@/components/turnstile";
import { BUSINESS_TYPES, LICENCE_COUNTRIES, type LicenceField } from "@/lib/site/licence";
import type { SiteLang } from "@/lib/site/routes";

export type LicenceLabels = {
  fields: Record<LicenceField, string>;
  types: Record<(typeof BUSINESS_TYPES)[number], string>;
  optional: string;
  pagesHint: string;
  privacyBefore: string;
  privacyLink: string;
  privacyAfter: string;
  privacyHref: string;
  submit: string;
  sending: string;
  doneTitle: string;
  doneText: string;
  errRequired: string;
  errInvalid: string;
  errPrivacy: string;
};

/**
 * Modulo «Richiedi la tua licenza gratuita»: i dati essenziali dell'azienda,
 * la verifica di Turnstile e il consenso. Gli errori restano accanto al campo.
 */
export function LicenceForm({ lang, siteKey, labels }: { lang: SiteLang; siteKey: string; labels: LicenceLabels }) {
  const [state, dispatch, pending] = useActionState<LicenceState, FormData>(submitLicence.bind(null, lang), null);
  const countries = useMemo(() => {
    let names: Intl.DisplayNames | null = null;
    try {
      names = new Intl.DisplayNames([lang], { type: "region" });
    } catch {
      names = null;
    }
    return LICENCE_COUNTRIES.map((code) => ({ code, name: names?.of(code) ?? code }));
  }, [lang]);

  if (state?.done) {
    return (
      <div className="site-card site-licence-done" role="status" data-testid="licence-done">
        <h2 className="site-h3">{labels.doneTitle}</h2>
        <p>{labels.doneText}</p>
      </div>
    );
  }

  const err = (field: LicenceField | "privacy") => {
    const kind = state?.fields?.[field];
    if (!kind) return null;
    const text = field === "privacy" ? labels.errPrivacy : kind === "required" ? labels.errRequired : labels.errInvalid;
    return (
      <span className="site-field-error" id={`licence-${field}-error`} data-testid={`licence-${field}-error`}>
        {text}
      </span>
    );
  };
  const aria = (field: LicenceField | "privacy") =>
    state?.fields?.[field] ? { "aria-invalid": true as const, "aria-describedby": `licence-${field}-error` } : {};
  const label = (field: LicenceField, optional = false) => (
    <span className="site-field-label">
      {labels.fields[field]}
      {optional ? <span className="site-field-optional"> ({labels.optional})</span> : null}
    </span>
  );

  return (
    <form
      className="site-form"
      data-testid="licence-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => dispatch(data));
      }}
    >
      <label className="site-field site-field-wide">
        {label("company")}
        <input name="company" className="site-input" autoComplete="organization" maxLength={160} required {...aria("company")} />
        {err("company")}
      </label>
      <label className="site-field site-field-wide">
        {label("address")}
        <input name="address" className="site-input" autoComplete="street-address" maxLength={300} required {...aria("address")} />
        {err("address")}
      </label>
      <label className="site-field">
        {label("country")}
        <select name="country" className="site-input" defaultValue="ES" autoComplete="country" {...aria("country")}>
          {countries.map((c) => (
            <option key={c.code} value={c.code}>
              {c.name}
            </option>
          ))}
        </select>
        {err("country")}
      </label>
      <label className="site-field">
        {label("vat")}
        <input name="vat" className="site-input" maxLength={30} autoCapitalize="characters" required {...aria("vat")} />
        {err("vat")}
      </label>
      <label className="site-field">
        {label("business")}
        <select name="business" className="site-input" defaultValue="restaurant" {...aria("business")}>
          {BUSINESS_TYPES.map((type) => (
            <option key={type} value={type}>
              {labels.types[type]}
            </option>
          ))}
        </select>
        {err("business")}
      </label>
      <label className="site-field">
        {label("pages")}
        <input name="pages" type="number" inputMode="numeric" min={1} max={1000} defaultValue={1} className="site-input" required {...aria("pages")} />
        <span className="site-field-hint">{labels.pagesHint}</span>
        {err("pages")}
      </label>
      <label className="site-field site-field-wide">
        {label("contact")}
        <input name="contact" className="site-input" autoComplete="name" maxLength={120} required {...aria("contact")} />
        {err("contact")}
      </label>
      <label className="site-field">
        {label("email")}
        <input name="email" type="email" className="site-input" autoComplete="email" maxLength={190} required {...aria("email")} />
        {err("email")}
      </label>
      <label className="site-field">
        {label("phone", true)}
        <input name="phone" type="tel" className="site-input" autoComplete="tel" maxLength={30} {...aria("phone")} />
        {err("phone")}
      </label>
      <label className="site-field site-field-wide">
        {label("message", true)}
        <textarea name="message" className="site-input" rows={3} maxLength={1000} {...aria("message")} />
        {err("message")}
      </label>
      <div className="site-field site-field-wide">
        <label className="site-check">
          <input type="checkbox" name="privacy" {...aria("privacy")} data-testid="licence-privacy" />
          <span>
            {labels.privacyBefore}
            <a href={labels.privacyHref} className="site-link" target="_blank" rel="noopener">
              {labels.privacyLink}
            </a>
            {labels.privacyAfter}
          </span>
        </label>
        {err("privacy")}
      </div>
      <OriginFields />
      <div className="site-field-wide">
        <Turnstile siteKey={siteKey} language={lang} />
      </div>
      {state?.error ? (
        <p className="site-form-error site-field-wide" role="alert" data-testid="licence-error">
          {state.error}
        </p>
      ) : null}
      <div className="site-field-wide">
        <button type="submit" className="site-button" disabled={pending} aria-busy={pending} data-testid="licence-submit">
          {pending ? labels.sending : labels.submit}
        </button>
      </div>
    </form>
  );
}
