import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { EditorShell } from "@/components/editor/shell";
import { editorTranslator, isPlatformAdmin } from "@/lib/editor/context";
import { createSessionClient } from "@/lib/supabase/server-client";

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
  const supabase = await createSessionClient();
  const [{ t }, { data }] = await Promise.all([editorTranslator(), supabase.auth.getUser()]);
  // Admin della piattaforma: link visibile solo a chi ha platform_role = admin.
  const [admin, partner] = data.user
    ? await Promise.all([isPlatformAdmin(supabase, data.user.id), supabase.rpc("my_partner").then((r) => Boolean(r.data))])
    : [false, false];
  return (
    <nav className="flex items-center gap-1 text-sm font-semibold">
      {admin ? (
        <Link href="/app/admin" className="flex min-h-11 items-center px-2" data-testid="nav-admin">
          {t("editor.admin")}
        </Link>
      ) : null}
      {partner ? (
        <Link href="/app/partner" className="flex min-h-11 items-center px-2" data-testid="nav-partner">
          {t("editor.partner.nav")}
        </Link>
      ) : null}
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
