"use client";

import { useEffect, useState } from "react";

import { OriginFields } from "@/components/site/origin";
import { isValidSlug, slugify } from "@/lib/slug";

/**
 * Campo «donkeytap.com/tuo-nome» della home (fase 2, docs/PIANO-SITO.md):
 * controlla mentre si scrive se l'indirizzo è libero (/api/slug, che chiama
 * slug_check) e porta alla registrazione con l'indirizzo già scritto
 * (/crea?nome=…). Senza JavaScript è un normale modulo GET verso /crea.
 */
export function NameField({
  site,
  labels,
  testId,
}: {
  site: string;
  labels: { field: string; placeholder: string; submit: string; free: string; taken: string; invalid: string; checking: string };
  testId: string;
}) {
  const [raw, setRaw] = useState("");
  const [state, setState] = useState<{ slug: string; result: string } | null>(null);
  const slug = slugify(raw);

  useEffect(() => {
    if (!isValidSlug(slug)) return;
    const timer = setTimeout(async () => {
      const result = await fetch(`/api/slug?n=${encodeURIComponent(slug)}`)
        .then((r) => r.json() as Promise<{ result?: unknown }>)
        .then((r) => (typeof r.result === "string" ? r.result : "invalid"))
        .catch(() => "invalid");
      setState({ slug, result });
    }, 350);
    return () => clearTimeout(timer);
  }, [slug]);

  const status = !slug ? null : !isValidSlug(slug) ? "invalid" : state?.slug === slug ? state.result : "checking";
  const message =
    status === "ok" ? labels.free : status === "taken" ? labels.taken : status === "invalid" ? labels.invalid : status ? labels.checking : "";

  return (
    <form action="/crea" method="get" className="site-name" data-testid={testId}>
      <label className="site-name-box">
        <span className="sr-only">{labels.field}</span>
        <span className="site-name-prefix" aria-hidden="true">
          {site}/
        </span>
        <input
          type="text"
          inputMode="url"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={60}
          value={raw}
          onChange={(event) => setRaw(event.target.value)}
          placeholder={labels.placeholder}
          aria-describedby={`${testId}-status`}
          className="site-name-input"
          data-testid={`${testId}-input`}
        />
      </label>
      {/* Il valore inviato è quello già ripulito (minuscole, trattini). */}
      <input type="hidden" name="nome" value={isValidSlug(slug) && status !== "taken" ? slug : ""} />
      <OriginFields />
      <button type="submit" className="site-button" data-testid={`${testId}-submit`}>
        {labels.submit}
      </button>
      <p id={`${testId}-status`} role="status" className="site-name-status" data-status={status ?? undefined} data-testid={`${testId}-status`}>
        {message}
      </p>
    </form>
  );
}
