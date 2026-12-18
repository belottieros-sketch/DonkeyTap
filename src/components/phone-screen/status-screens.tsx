import { CircleSlash, SearchX } from "lucide-react";

import type { Locale } from "@/lib/i18n/config";
import type { Translator } from "@/lib/i18n/translator";

import { ThemedFrame } from "./phone-screen";

/** Colore neutro per le pagine che non appartengono a un profilo. */
const NEUTRAL = { accent: "#334155", tileShape: "rounded" as const };

export function StatusScreen({
  kind,
  locale,
  t,
}: {
  kind: "not_found" | "suspended";
  locale: Locale;
  t: Translator;
}) {
  const Icon = kind === "suspended" ? CircleSlash : SearchX;
  const title = kind === "suspended" ? t("status.suspendedTitle") : t("status.notFoundTitle");
  const body = kind === "suspended" ? t("status.suspendedBody") : t("status.notFoundBody");
  return (
    <ThemedFrame profile={NEUTRAL} locale={locale}>
      <main className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center" data-testid={`status-${kind}`}>
        <Icon aria-hidden="true" className="size-12 text-[var(--dt-muted)]" />
        <h1 className="text-2xl font-bold">{title}</h1>
        <p className="dt-break text-[var(--dt-muted)]">{body}</p>
      </main>
      <p className="p-4 text-center text-xs text-[var(--dt-muted)]">{t("status.madeWith")}</p>
    </ThemedFrame>
  );
}

/** Scheletro mostrato durante il caricamento: stessa struttura della schermata. */
export function ScreenSkeleton() {
  return (
    <ThemedFrame profile={NEUTRAL} locale="es">
      <div className="flex flex-1 flex-col gap-5 pb-28 motion-safe:animate-pulse" aria-busy="true" data-testid="screen-skeleton">
        <div className="mx-3 mt-14 flex items-center gap-3 rounded-3xl bg-[var(--dt-line)]/60 p-3">
          <div className="size-16 rounded-full bg-[var(--dt-line)]" />
          <div className="flex flex-1 flex-col gap-2">
            <div className="h-5 w-40 rounded bg-[var(--dt-line)]" />
            <div className="h-4 w-52 rounded bg-[var(--dt-line)]" />
          </div>
        </div>
        <ul className="dt-grid px-2.5">
          {Array.from({ length: 8 }, (_, i) => (
            <li key={i} className="flex flex-col items-center gap-2 py-2">
              <div className="size-14 rounded-[28%] bg-[var(--dt-line)]" />
              <div className="h-3 w-12 rounded bg-[var(--dt-line)]" />
            </li>
          ))}
        </ul>
      </div>
    </ThemedFrame>
  );
}
