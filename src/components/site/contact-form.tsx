"use client";

import { startTransition, useActionState } from "react";

import { submitContact, type ContactState } from "@/app/contact-actions";
import { OriginFields } from "@/components/site/origin";
import { Turnstile } from "@/components/turnstile";
import { CONTACT_TOPICS, type ContactField, type ContactTopic } from "@/lib/site/contact";
import type { SiteLang } from "@/lib/site/routes";

export type ContactLabels = {
  fields: Record<ContactField, string>;
  topics: Record<ContactTopic, string>;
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

/** Modulo «Scrivici» della pagina Contatti (fase 5): pochi campi, Turnstile e consenso. */
export function ContactForm({ lang, siteKey, labels }: { lang: SiteLang; siteKey: string; labels: ContactLabels }) {
  const [state, dispatch, pending] = useActionState<ContactState, FormData>(submitContact.bind(null, lang), null);

  if (state?.done) {
    return (
      <div className="site-card site-licence-done" role="status" data-testid="contact-done">
        <h2 className="site-h3">{labels.doneTitle}</h2>
        <p>{labels.doneText}</p>
      </div>
    );
  }

  const err = (field: ContactField | "privacy") => {
    const kind = state?.fields?.[field];
    if (!kind) return null;
    const text = field === "privacy" ? labels.errPrivacy : kind === "required" ? labels.errRequired : labels.errInvalid;
    return (
      <span className="site-field-error" id={`contact-${field}-error`} data-testid={`contact-${field}-error`}>
        {text}
      </span>
    );
  };
  const aria = (field: ContactField | "privacy") =>
    state?.fields?.[field] ? { "aria-invalid": true as const, "aria-describedby": `contact-${field}-error` } : {};

  return (
    <form
      className="site-form"
      data-testid="contact-form"
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        startTransition(() => dispatch(data));
      }}
    >
      <label className="site-field">
        <span className="site-field-label">{labels.fields.name}</span>
        <input name="name" className="site-input" autoComplete="name" maxLength={80} required {...aria("name")} />
        {err("name")}
      </label>
      <label className="site-field">
        <span className="site-field-label">{labels.fields.email}</span>
        <input name="email" type="email" className="site-input" autoComplete="email" maxLength={190} required {...aria("email")} />
        {err("email")}
      </label>
      <label className="site-field site-field-wide">
        <span className="site-field-label">{labels.fields.topic}</span>
        <select name="topic" className="site-input" defaultValue="info" {...aria("topic")}>
          {CONTACT_TOPICS.map((topic) => (
            <option key={topic} value={topic}>
              {labels.topics[topic]}
            </option>
          ))}
        </select>
        {err("topic")}
      </label>
      <label className="site-field site-field-wide">
        <span className="site-field-label">{labels.fields.message}</span>
        <textarea name="message" className="site-input" rows={5} maxLength={2000} required {...aria("message")} />
        {err("message")}
      </label>
      <div className="site-field site-field-wide">
        <label className="site-check">
          <input type="checkbox" name="privacy" {...aria("privacy")} data-testid="contact-privacy" />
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
        <p className="site-form-error site-field-wide" role="alert" data-testid="contact-error">
          {state.error}
        </p>
      ) : null}
      <div className="site-field-wide">
        <button type="submit" className="site-button" disabled={pending} aria-busy={pending} data-testid="contact-submit">
          {pending ? labels.sending : labels.submit}
        </button>
      </div>
    </form>
  );
}
