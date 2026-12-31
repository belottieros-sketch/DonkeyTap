import type { ReactNode } from "react";

/* Pezzi comuni della Panoramica del proprietario (docs/PIANO-PANORAMICA.md). */

export function Stat({ label, value, testId, tone }: { label: string; value: ReactNode; testId?: string; tone?: "good" | "bad" }) {
  return (
    <div className="ed-card min-w-0">
      <dt className="text-sm text-muted">{label}</dt>
      <dd
        className={`text-xl font-bold tabular-nums break-words ${tone === "bad" ? "text-[#b42318] dark:text-[#ff8a80]" : tone === "good" ? "text-[#00706b] dark:text-[#2cc2b6]" : ""}`}
        data-testid={testId}
      >
        {value}
      </dd>
    </div>
  );
}

export function Bars({ rows, label, testId }: { rows: { key: string; count: number }[]; label: (key: string) => string; testId: string }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <ul className="flex flex-col gap-2" data-testid={testId}>
      {rows.map((r) => (
        <li key={r.key} className="flex flex-col gap-1">
          <div className="flex justify-between gap-3 text-sm">
            <span className="break-words">{label(r.key)}</span>
            <span className="font-semibold tabular-nums">{r.count}</span>
          </div>
          <div className="h-2 rounded-full bg-black/5 dark:bg-white/10" aria-hidden="true">
            <div className="h-2 rounded-full bg-[#1FA198]" style={{ width: `${(r.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Data «2026-12-31» nella lingua dell'editor, senza spostamenti di fuso. */
export function day(value: string | null | undefined, locale: string): string {
  if (!value) return "";
  return new Date(`${value.slice(0, 10)}T12:00:00Z`).toLocaleDateString(locale, { timeZone: "UTC" });
}
