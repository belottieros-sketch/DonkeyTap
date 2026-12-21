import Link from "next/link";
import type { ReactNode } from "react";

/** Cornice delle pagine dell'editor: logo DonkeyTap e contenuto a larghezza telefono. */
export function EditorShell({ children, nav }: { children: ReactNode; nav?: ReactNode }) {
  return (
    <div className="min-h-dvh bg-surface">
      <header className="sticky top-0 z-10 border-b border-line bg-background/95 backdrop-blur">
        <div className="mx-auto flex min-h-14 w-full max-w-[34rem] items-center justify-between gap-3 px-4 lg:max-w-[70rem] lg:px-6">
          <Link href="/app" className="flex min-h-11 items-center" aria-label="DonkeyTap">
            {/* eslint-disable-next-line @next/next/no-img-element -- logo SVG statico */}
            <img src="/brand/donkeytap.svg" alt="DonkeyTap" className="h-7 w-auto dark:hidden" />
            {/* eslint-disable-next-line @next/next/no-img-element -- logo SVG statico */}
            <img src="/brand/donkeytap-negativo.svg" alt="DonkeyTap" className="hidden h-7 w-auto dark:block" />
          </Link>
          {nav}
        </div>
      </header>
      <main>{children}</main>
    </div>
  );
}
