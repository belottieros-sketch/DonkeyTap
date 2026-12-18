"use client";

import { useState } from "react";

import { slugify } from "@/lib/editor/tiles";

/** Nome e indirizzo della nuova pagina: l'indirizzo segue il nome finché non lo tocchi. */
export function NameAndSlug({ labels }: { labels: { name: string; slug: string; hint: string } }) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [touched, setTouched] = useState(false);
  const shown = touched ? slug : slugify(name);
  return (
    <>
      <label className="ed-field">
        {labels.name}
        <input className="ed-input" name="name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} data-testid="page-name" />
      </label>
      <label className="ed-field">
        {labels.slug}
        <input
          className="ed-input"
          name="slug"
          required
          minLength={3}
          maxLength={40}
          pattern="[a-z0-9-]{3,40}"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          value={shown}
          onChange={(e) => {
            setTouched(true);
            setSlug(e.target.value.toLowerCase());
          }}
          data-testid="page-slug"
        />
        <span className="ed-hint break-all">{labels.hint.replace("{url}", `/p/${shown || "…"}`)}</span>
      </label>
    </>
  );
}
