"use client";

import { RotateCw } from "lucide-react";
import { useSyncExternalStore } from "react";

import { parseAcceptLanguage, type Locale } from "@/lib/i18n/config";
import de from "../../../messages/de.json";
import en from "../../../messages/en.json";
import es from "../../../messages/es.json";
import it from "../../../messages/it.json";
import ru from "../../../messages/ru.json";

const STATUS: Record<Locale, typeof es.status> = {
  es: es.status,
  en: en.status,
  it: it.status,
  de: de.status,
  ru: ru.status,
};

function browserLocale(): Locale {
  return parseAcceptLanguage(navigator.languages.join(","))[0] ?? "es";
}

/** Errore di caricamento della schermata (es. database irraggiungibile). */
export default function ScreenError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const locale = useSyncExternalStore(() => () => {}, browserLocale, () => "es" as Locale);
  const text = STATUS[locale];
  return (
    <main
      lang={locale}
      className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-3 p-8 text-center"
      data-testid="status-error"
    >
      <h1 className="text-2xl font-bold">{text.errorTitle}</h1>
      <p className="text-muted">{text.errorBody}</p>
      <button
        type="button"
        onClick={reset}
        className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-full bg-foreground px-5 text-background"
      >
        <RotateCw aria-hidden="true" className="size-4" />
        {text.retry}
      </button>
    </main>
  );
}
