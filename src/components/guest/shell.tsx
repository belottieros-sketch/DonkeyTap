import Link from "next/link";
import type { ReactNode } from "react";

import type { Locale } from "@/lib/i18n/config";

import { GuestLanguage } from "./language";

/** Cornice delle pagine dell'ospite (T5.5): logo che porta alla rubrica e contenuto a larghezza telefono. */
export function GuestShell({
  children,
  nav,
  language,
}: {
  children: ReactNode;
  nav?: ReactNode;
  /** Scelta della lingua in fondo alla pagina. */
  language?: { current: Locale; label: string };
}) {
  return (
    <div className="min-h-dvh bg-surface">
      <header className="sticky top-0 z-10 border-b border-line bg-background/95 backdrop-blur">
        <div className="mx-auto flex min-h-14 w-full max-w-[34rem] items-center justify-between gap-3 px-4">
          <Link href="/rubrica" className="flex min-h-11 items-center" aria-label="DonkeyTap">
            {/* eslint-disable-next-line @next/next/no-img-element -- logo SVG statico */}
            <img src="/brand/donkeytap.svg" alt="DonkeyTap" className="h-7 w-auto dark:hidden" />
            {/* eslint-disable-next-line @next/next/no-img-element -- logo SVG statico */}
            <img src="/brand/donkeytap-negativo.svg" alt="DonkeyTap" className="hidden h-7 w-auto dark:block" />
          </Link>
          {nav}
        </div>
      </header>
      <main>{children}</main>
      {language ? <GuestLanguage current={language.current} label={language.label} /> : null}
      <footer className="mx-auto flex w-full max-w-[34rem] justify-center gap-4 px-4 pb-6 text-sm text-muted">
        {/* Testi legali (T6): nomi uguali in tutte le lingue. */}
        <Link href="/privacy" className="flex min-h-11 items-center underline">
          Privacy
        </Link>
        <Link href="/cookie" className="flex min-h-11 items-center underline">
          Cookie
        </Link>
      </footer>
    </div>
  );
}
