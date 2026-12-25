"use client";

import { useEffect, useMemo, useState } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { OriginFields } from "@/components/site/origin";
import { TileIcon } from "@/components/phone-screen/tile-icon";
import { isValidSlug, slugify } from "@/lib/editor/tiles";
import { createBrowserSessionClient } from "@/lib/supabase/browser-client";

import { startOpenSignup } from "./actions";

type Labels = Record<
  "kind" | "name" | "slug" | "slugHint" | "free" | "taken" | "invalid" | "checking" | "next" | "pending" | "linktree" | "linktreeHint",
  string
>;

const ICONS: Record<string, string> = {
  restaurant: "utensils",
  rental: "house",
  municipality: "landmark",
  person: "contact",
  business: "briefcase",
};

/**
 * Primo passo della registrazione libera: tipo, nome e indirizzo, con il
 * controllo della disponibilità mentre si scrive (slug_check, anche anonimo).
 */
export function OpenSignupForm({
  templates,
  labels,
  supabase,
  site,
  lang,
  initialSlug = "",
}: {
  templates: { key: string; name: string }[];
  /** Indirizzo già scelto nel campo della home (/crea?nome=…). */
  initialSlug?: string;
  labels: Labels;
  supabase: { url: string; key: string };
  site: string;
  lang: string;
}) {
  const [name, setName] = useState("");
  const [slug, setSlug] = useState(initialSlug);
  const [touched, setTouched] = useState(initialSlug !== "");
  const [state, setState] = useState<{ slug: string; result: string } | null>(null);
  const shown = touched ? slug : slugify(name);
  const client = useMemo(() => createBrowserSessionClient(supabase.url, supabase.key), [supabase.url, supabase.key]);

  useEffect(() => {
    if (!isValidSlug(shown)) return;
    const timer = setTimeout(async () => {
      const { data } = await client.rpc("slug_check", { p_slug: shown });
      setState({ slug: shown, result: typeof data === "string" ? data : "invalid" });
    }, 350);
    return () => clearTimeout(timer);
  }, [shown, client]);

  const status = !shown
    ? null
    : !isValidSlug(shown)
      ? "invalid"
      : state?.slug === shown
        ? state.result
        : "checking";
  const message =
    status === "ok" ? labels.free : status === "taken" ? labels.taken : status === "invalid" ? labels.invalid : status ? labels.checking : null;

  return (
    <ActionForm action={startOpenSignup} submitLabel={labels.next} pendingLabel={labels.pending} testId="open-form">
      <input type="hidden" name="lang" value={lang} />
      <OriginFields />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 font-semibold">{labels.kind}</legend>
        {templates.map((tpl, index) => (
          <label key={tpl.key} className="ed-choice">
            <input type="radio" name="template" value={tpl.key} defaultChecked={index === 0} required data-testid={`open-template-${tpl.key}`} />
            <TileIcon name={ICONS[tpl.key] ?? "globe"} className="size-5" />
            <span className="font-medium">{tpl.name}</span>
          </label>
        ))}
      </fieldset>
      <label className="ed-field">
        {labels.name}
        <input className="ed-input" name="name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} data-testid="open-name" />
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
          aria-describedby="open-slug-status"
          data-testid="open-slug"
        />
        <span className="ed-hint break-all">{labels.slugHint.replace("{url}", `${site}/${shown || "…"}`)}</span>
        <span
          id="open-slug-status"
          className="ed-hint font-semibold"
          data-status={status ?? ""}
          role="status"
          data-testid="open-slug-status"
        >
          {message}
        </span>
      </label>
      <label className="ed-field">
        {labels.linktree}
        <input className="ed-input" name="linktree" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="linktr.ee/…" data-testid="open-linktree" />
        <span className="ed-hint">{labels.linktreeHint}</span>
      </label>
    </ActionForm>
  );
}
