"use client";

import { useRef, useState, useTransition } from "react";

import type { Locale, LocalizedText } from "@/lib/i18n/config";
import { parseCsv, parseMenuSheet, type AllergenName, type SheetCell, type SheetResult } from "@/lib/menu/sheet";

import { importMenu } from "../../../../menu-actions";

export type ImportLabels = {
  choose: string;
  reading: string;
  hint: string;
  replaceWarning: string;
  summary: string;
  languages: string;
  confirm: string;
  confirming: string;
  cancel: string;
  issuesTitle: string;
  more: string;
  errors: Record<"noHeader" | "empty" | "tooMany" | "read" | "issues", string>;
  issues: Record<"price" | "allergen" | "available" | "name" | "tooLong" | "noDish", string>;
};

const fill = (template: string, values: Record<string, string | number>) =>
  template.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? ""));

const MAX_SHOWN = 12;

/**
 * Menù dal foglio (T4): il file si legge nel telefono (Excel con
 * read-excel-file, CSV a mano), si mostra un riassunto con gli errori riga
 * per riga e solo con "Conferma" il server sostituisce il menù.
 */
export function MenuImport({
  profileId,
  tileId,
  base,
  catalog,
  fallbackSection,
  hasItems,
  labels,
}: {
  profileId: string;
  tileId: string;
  base: Locale;
  catalog: AllergenName[];
  fallbackSection: LocalizedText;
  hasItems: boolean;
  labels: ImportLabels;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [result, setResult] = useState<SheetResult | { ok: false; error: "read"; issues: [] } | null>(null);
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  async function read(file: File) {
    setMessage(null);
    setResult(null);
    setReading(true);
    try {
      let rows: SheetCell[][];
      if (/\.csv$/i.test(file.name) || file.type === "text/csv") {
        rows = parseCsv(await file.text());
      } else {
        const { readSheet } = await import("read-excel-file/browser");
        rows = (await readSheet(file)) as SheetCell[][];
      }
      setResult(parseMenuSheet(rows, base, catalog, fallbackSection));
    } catch {
      setResult({ ok: false, error: "read", issues: [] });
    } finally {
      setReading(false);
      if (input.current) input.current.value = "";
    }
  }

  function confirm() {
    if (!result?.ok) return;
    const menu = result.menu;
    startTransition(async () => {
      const state = await importMenu(profileId, tileId, menu);
      if (state?.error) setMessage({ kind: "error", text: state.error });
      else {
        setResult(null);
        setMessage(state?.ok ? { kind: "ok", text: state.ok } : null);
      }
    });
  }

  const textOf = (value: LocalizedText) => value[base] ?? Object.values(value)[0] ?? "";

  return (
    <div className="flex flex-col gap-3" data-testid="menu-import">
      <label className="ed-button" data-variant="soft" aria-busy={reading}>
        {reading ? labels.reading : labels.choose}
        <input
          ref={input}
          type="file"
          accept=".xlsx,.csv,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
          className="sr-only"
          disabled={reading || pending}
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void read(file);
          }}
          data-testid="menu-file"
        />
      </label>
      <p className="ed-hint">{labels.hint}</p>

      {result && !result.ok ? (
        <div className="ed-message" data-kind="error" role="alert" data-testid="import-error">
          <p className="font-semibold">{labels.errors[result.error]}</p>
          {result.issues.length ? (
            <ul className="mt-2 list-disc pl-5 text-sm">
              {result.issues.slice(0, MAX_SHOWN).map((issue, index) => (
                <li key={index} data-testid="import-issue">
                  {fill(labels.issues[issue.code], { row: issue.row, value: issue.value })}
                </li>
              ))}
              {result.issues.length > MAX_SHOWN ? <li>{fill(labels.more, { count: result.issues.length - MAX_SHOWN })}</li> : null}
            </ul>
          ) : null}
        </div>
      ) : null}

      {result?.ok ? (
        <div className="flex flex-col gap-3 rounded-xl border border-line p-3" data-testid="import-preview">
          <p className="font-semibold" data-testid="import-summary">
            {fill(labels.summary, { sections: result.menu.sections.length, items: result.items })}
          </p>
          <p className="text-sm text-muted">
            {labels.languages}: {result.languages.map((l) => l.toUpperCase()).join(", ")}
          </p>
          <ul className="flex flex-col gap-1 text-sm">
            {result.menu.sections.map((section, index) => (
              <li key={index} className="dt-break">
                <span className="font-semibold">{textOf(section.name)}</span>
                <span className="text-muted"> · {section.items.slice(0, 3).map((i) => textOf(i.name)).join(", ")}{section.items.length > 3 ? "…" : ""}</span>
              </li>
            ))}
          </ul>
          {hasItems ? <p className="ed-hint">{labels.replaceWarning}</p> : null}
          <div className="flex gap-2">
            <button type="button" className="ed-button flex-1" onClick={confirm} disabled={pending} aria-busy={pending} data-testid="import-confirm">
              {pending ? labels.confirming : labels.confirm}
            </button>
            <button type="button" className="ed-button" data-variant="soft" onClick={() => setResult(null)} disabled={pending}>
              {labels.cancel}
            </button>
          </div>
        </div>
      ) : null}

      {message ? (
        <p className="ed-message" data-kind={message.kind} role={message.kind === "error" ? "alert" : "status"} data-testid="import-message">
          {message.text}
        </p>
      ) : null}
    </div>
  );
}
