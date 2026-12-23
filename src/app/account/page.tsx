import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BookUser, Download, LogOut, Trash2 } from "lucide-react";

import { guestSignOut } from "@/app/accedi/actions";
import { GuestShell } from "@/components/guest/shell";
import { worksOnPages } from "@/lib/guest";
import { guestTranslator } from "@/lib/guest";
import { createSessionClient } from "@/lib/supabase/server-client";

import { deleteAccount } from "./actions";

export const metadata: Metadata = { title: "DonkeyTap", robots: { index: false, follow: false } };

/** Account dell'ospite (T5.5, privacy): email, dati da scaricare, cancellazione, uscita. */
export default function Page({ searchParams }: PageProps<"/account">) {
  return (
    <Suspense fallback={<GuestShell><div className="ed-page" /></GuestShell>}>
      <Account searchParams={searchParams} />
    </Suspense>
  );
}

async function Account({ searchParams }: { searchParams: PageProps<"/account">["searchParams"] }) {
  const query = await searchParams;
  const supabase = await createSessionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/entra?next=%2Faccount");
  const [{ t, locale }, pages] = await Promise.all([guestTranslator(query.lang), worksOnPages(supabase, auth.user.id)]);
  const error = Array.isArray(query.errore) ? query.errore[0] : query.errore;

  return (
    <GuestShell
      language={{ current: locale, label: t("screen.language") }}
      myPages={pages ? t("owner.myPages") : undefined}
      nav={
        <Link href="/rubrica" className="ed-button" data-variant="soft" data-testid="book-link">
          <BookUser aria-hidden="true" className="size-4" />
          {t("guest.book.title")}
        </Link>
      }
    >
      <div className="ed-page">
        <h1 className="text-2xl font-bold">{t("guest.account.title")}</h1>
        <p className="dt-break" data-testid="account-email">
          {t("guest.account.email")}: <b>{auth.user.email}</b>
        </p>
        <section className="ed-card">
          <h2 className="font-semibold">{t("guest.account.export")}</h2>
          <p className="text-sm text-muted">{t("guest.account.exportHint")}</p>
          <a href="/account/dati" className="ed-button" data-variant="soft" data-testid="account-export" download>
            <Download aria-hidden="true" className="size-4" />
            {t("guest.account.exportButton")}
          </a>
        </section>
        <form action={guestSignOut} className="ed-card">
          <button type="submit" className="ed-button" data-variant="soft" data-testid="guest-sign-out">
            <LogOut aria-hidden="true" className="size-4" />
            {t("guest.account.signOut")}
          </button>
        </form>
        <form action={deleteAccount} className="ed-card" data-testid="account-delete-form">
          <h2 className="font-semibold">{t("guest.account.delete")}</h2>
          <p className="text-sm text-muted">{t("guest.account.deleteHint")}</p>
          {error ? (
            <p className="ed-message" data-kind="error" role="alert" data-testid="account-error">
              {t(error === "org" ? "guest.account.hasOrganizations" : error === "confirm" ? "guest.account.confirmMissing" : "guest.account.error")}
            </p>
          ) : null}
          <label className="ed-check">
            <input type="checkbox" name="confirm" value="1" required data-testid="account-delete-confirm" />
            {t("guest.account.deleteConfirm")}
          </label>
          <button type="submit" className="ed-button" data-variant="danger" data-testid="account-delete">
            <Trash2 aria-hidden="true" className="size-4" />
            {t("guest.account.deleteButton")}
          </button>
        </form>
      </div>
    </GuestShell>
  );
}
