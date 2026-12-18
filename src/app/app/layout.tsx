import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { EditorShell } from "@/components/editor/shell";
import { editorTranslator } from "@/lib/editor/context";

import { signOut } from "../accedi/actions";

export const metadata: Metadata = { title: "DonkeyTap", robots: { index: false, follow: false } };

export default function EditorLayout({ children }: LayoutProps<"/app">) {
  return (
    <EditorShell
      nav={
        <Suspense fallback={null}>
          <Nav />
        </Suspense>
      }
    >
      {children}
    </EditorShell>
  );
}

async function Nav() {
  const { t } = await editorTranslator();
  return (
    <nav className="flex items-center gap-1 text-sm font-semibold">
      <Link href="/app/organizzazione" className="flex min-h-11 items-center px-2" data-testid="nav-organization">
        {t("editor.organization")}
      </Link>
      <form action={signOut}>
        <button type="submit" className="min-h-11 px-2 text-muted" data-testid="sign-out">
          {t("auth.signOut")}
        </button>
      </form>
    </nav>
  );
}
