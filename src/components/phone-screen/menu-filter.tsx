"use client";

import { useId, useState } from "react";

/**
 * Filtro allergeni del menù (T4): nasconde i piatti che contengono gli
 * allergeni scelti. Lavora solo con il CSS (attributo data-a dei piatti),
 * senza toccare l'HTML arrivato dal server; nessun dato salvato.
 */
export function MenuFilter({
  allergens,
  labels,
}: {
  allergens: { number: number; name: string }[];
  labels: { title: string; hint: string; active: string };
}) {
  const [excluded, setExcluded] = useState<number[]>([]);
  const id = useId();
  const css = excluded.map((n) => `[data-menu] [data-a~="${n}"]{display:none}`).join("");

  return (
    <details className="dt-card px-4" data-testid="menu-filter">
      <summary className="flex min-h-11 cursor-pointer items-center justify-between gap-2 font-semibold">
        <span>{labels.title}</span>
        {excluded.length ? <span className="text-sm font-normal text-[var(--dt-muted)]">{labels.active.replace("{count}", String(excluded.length))}</span> : null}
      </summary>
      <p className="pb-2 text-sm text-[var(--dt-muted)]" id={`${id}-hint`}>
        {labels.hint}
      </p>
      <ul className="grid grid-cols-1 gap-x-3 pb-3 min-[360px]:grid-cols-2" aria-describedby={`${id}-hint`}>
        {allergens.map((a) => (
          <li key={a.number}>
            <label className="flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                className="size-5 accent-[var(--dt-accent)]"
                checked={excluded.includes(a.number)}
                onChange={(e) => setExcluded((prev) => (e.target.checked ? [...prev, a.number] : prev.filter((n) => n !== a.number)))}
                data-testid={`filter-${a.number}`}
              />
              <span className="dt-allergen" aria-hidden="true">
                {a.number}
              </span>
              <span className="min-w-0 break-words">{a.name}</span>
            </label>
          </li>
        ))}
      </ul>
      {css ? <style>{css}</style> : null}
    </details>
  );
}
