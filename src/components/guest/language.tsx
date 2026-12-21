"use client";

import { LOCALE_COOKIE, LOCALE_NAMES, LOCALES, type Locale } from "@/lib/i18n/config";

/**
 * Lingua delle pagine dell'ospite (T5.5): la stessa scelta delle schermate
 * pubbliche (cookie tecnico dt_lang), utile quando il browser dichiara
 * un'altra lingua rispetto al telefono.
 */
export function GuestLanguage({ current, label }: { current: Locale; label: string }) {
  return (
    <label className="mx-auto flex w-full max-w-[34rem] items-center justify-center gap-2 px-4 pb-8 text-sm text-muted">
      {label}
      <select
        className="ed-input w-auto"
        defaultValue={current}
        data-testid="guest-language"
        onChange={(event) => {
          document.cookie = `${LOCALE_COOKIE}=${event.currentTarget.value}; path=/; max-age=31536000; samesite=lax`;
          const url = new URL(window.location.href);
          url.searchParams.delete("lang");
          window.location.replace(url.toString());
        }}
      >
        {LOCALES.map((lang) => (
          <option key={lang} value={lang} lang={lang}>
            {LOCALE_NAMES[lang]}
          </option>
        ))}
      </select>
    </label>
  );
}
