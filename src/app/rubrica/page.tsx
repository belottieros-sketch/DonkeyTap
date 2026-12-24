import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { BookmarkPlus, Check, Clock, UserRound } from "lucide-react";

import { GuestShell } from "@/components/guest/shell";
import { worksOnPages } from "@/lib/guest";
import { InstallPrompt } from "@/components/guest/install-prompt";
import { parseAddressBook, type AddressBookEntry } from "@/lib/address-book";
import { guestTranslator, isSlug } from "@/lib/guest";
import { openingState } from "@/lib/hours";
import { isLocale, localized, type Locale, type LocalizedText } from "@/lib/i18n/config";
import type { Translator } from "@/lib/i18n/translator";
import { getPublicScreen, logoUrl } from "@/lib/public-screen";
import { createSessionClient } from "@/lib/supabase/server-client";

import { removeFromBook, saveToBook } from "./actions";
import { screenPath } from "@/lib/paths";

export const metadata: Metadata = { title: "DonkeyTap", robots: { index: false, follow: false } };

/**
 * Rubrica dell'ospite (T5.5, U1): le pagine salvate come contatti. Un tocco
 * apre la schermata aggiornata, un altro la toglie. È anche la pagina che si
 * apre dall'icona DonkeyTap sulla schermata Home (manifest).
 */
export default function Page({ searchParams }: PageProps<"/rubrica">) {
  return (
    <Suspense fallback={<GuestShell><div className="ed-page" /></GuestShell>}>
      <Book searchParams={searchParams} />
    </Suspense>
  );
}

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

async function Book({ searchParams }: { searchParams: PageProps<"/rubrica">["searchParams"] }) {
  const query = await searchParams;
  const toSave = one(query.salva);
  const supabase = await createSessionClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) {
    redirect(`/entra?next=${encodeURIComponent(isSlug(toSave) ? `/rubrica?salva=${toSave}` : "/rubrica")}`);
  }
  const [{ t, locale }, { data }, pages] = await Promise.all([
    guestTranslator(query.lang),
    supabase.rpc("get_address_book"),
    worksOnPages(supabase, auth.user.id),
  ]);
  const entries = parseAddressBook(data);
  const savedSlug = one(query.salvato);
  const justSaved = entries.find((e) => e.slug === savedSlug);
  const error = one(query.errore);

  return (
    <GuestShell
      language={{ current: locale, label: t("screen.language") }}
      myPages={pages ? t("owner.myPages") : undefined}
      nav={
        <Link href="/account" className="ed-button" data-variant="soft" data-testid="account-link">
          <UserRound aria-hidden="true" className="size-4" />
          {t("guest.account.title")}
        </Link>
      }
    >
      <div className="ed-page">
        <h1 className="text-2xl font-bold">{t("guest.book.title")}</h1>
        {isSlug(toSave) ? <SaveCard slug={toSave} entries={entries} t={t} locale={locale} /> : null}
        {justSaved ? (
          <p className="ed-message" role="status" data-testid="saved-message">
            <Check aria-hidden="true" className="inline size-4" /> {t("guest.book.saved", { name: nameOf(justSaved.name, justSaved, locale) })}
          </p>
        ) : null}
        {error ? (
          <p className="ed-message" data-kind="error" role="alert" data-testid="book-error">
            {t(error === "full" ? "guest.book.full" : "guest.book.missing")}
          </p>
        ) : null}
        {entries.length === 0 ? (
          <div className="ed-card text-center" data-testid="book-empty">
            <BookmarkPlus aria-hidden="true" className="mx-auto size-8 text-muted" />
            <p className="font-semibold">{t("guest.book.emptyTitle")}</p>
            <p className="text-muted">{t("guest.book.empty")}</p>
          </div>
        ) : (
          <ul className="flex flex-col gap-3" data-testid="book-list">
            {entries.map((entry) => (
              <Entry key={entry.slug} entry={entry} t={t} locale={locale} />
            ))}
          </ul>
        )}
        <InstallPrompt
          highlight={Boolean(justSaved)}
          labels={{
            title: t("guest.install.title"),
            hint: t("guest.install.hint"),
            install: t("guest.install.install"),
            iosTitle: t("guest.install.iosTitle"),
            iosStep1: t("guest.install.iosStep1"),
            iosStep2: t("guest.install.iosStep2"),
            iosStep3: t("guest.install.iosStep3"),
            show: t("guest.install.show"),
            later: t("guest.install.later"),
          }}
        />
      </div>
    </GuestShell>
  );
}

function nameOf(text: LocalizedText, entry: { defaultLanguage?: string | null }, locale: Locale): string {
  const fallback = isLocale(entry.defaultLanguage) ? entry.defaultLanguage : locale;
  return localized(text, locale, fallback)?.text ?? "DonkeyTap";
}

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() ?? "")
    .join("");
}

function Logo({ path, name, small = false }: { path: string | null; name: string; small?: boolean }) {
  const size = small ? "size-9 text-xs" : "size-12 text-sm";
  const url = logoUrl(path);
  return url ? (
    // eslint-disable-next-line @next/next/no-img-element -- logo già ridotto dall'editor
    <img src={url} alt="" className={`${size} shrink-0 rounded-full object-cover`} />
  ) : (
    <span aria-hidden="true" className={`${size} flex shrink-0 items-center justify-center rounded-full bg-foreground font-bold text-background`}>
      {initials(name)}
    </span>
  );
}

/** Chiede conferma prima di salvare: ci arriva il pulsante Salva della schermata. */
async function SaveCard({ slug, entries, t, locale }: { slug: string; entries: AddressBookEntry[]; t: Translator; locale: Locale }) {
  const existing = entries.find((e) => e.slug === slug);
  if (existing) {
    return (
      <p className="ed-message" role="status" data-testid="already-saved">
        {t("guest.book.already", { name: nameOf(existing.name, existing, locale) })}
      </p>
    );
  }
  const screen = await getPublicScreen(slug);
  if (screen.status !== "ok") {
    return (
      <p className="ed-message" data-kind="error" role="alert" data-testid="book-error">
        {t("guest.book.missing")}
      </p>
    );
  }
  const name = localized(screen.profile.name, locale, screen.profile.defaultLanguage)?.text ?? slug;
  return (
    <form action={saveToBook} className="ed-card" data-testid="save-card">
      <input type="hidden" name="slug" value={slug} />
      <div className="flex items-center gap-3">
        <Logo path={screen.profile.logo} name={name} />
        <p className="dt-break min-w-0 font-semibold">{t("guest.book.confirm", { name })}</p>
      </div>
      <button type="submit" className="ed-button" data-testid="save-confirm">
        <BookmarkPlus aria-hidden="true" className="size-4" />
        {t("guest.book.save")}
      </button>
    </form>
  );
}

function Entry({ entry, t, locale }: { entry: AddressBookEntry; t: Translator; locale: Locale }) {
  const name = nameOf(entry.name, entry, locale);
  const tagline = entry.available ? localized(entry.tagline, locale, isLocale(entry.defaultLanguage) ? entry.defaultLanguage : locale)?.text : null;
  const state = entry.available ? openingState(entry.openingHours, entry.timezone) : null;
  return (
    <li className="ed-card" data-testid="book-entry" data-slug={entry.slug} data-available={entry.available}>
      {entry.available ? (
        <Link href={screenPath(entry.slug)} className="flex min-h-11 items-center gap-3" data-testid="book-open" data-dt-screen="">
          <Logo path={entry.logo} name={name} />
          <span className="min-w-0">
            <span className="dt-break block font-semibold">{name}</span>
            {tagline ? <span className="dt-break block text-sm text-muted">{tagline}</span> : null}
            {state ? (
              <span className="flex items-center gap-1 text-sm" data-testid="book-status" data-open={state.open}>
                <Clock aria-hidden="true" className="size-3.5" />
                {state.open ? t("screen.openNow") : t("screen.closedNow")}
              </span>
            ) : null}
          </span>
        </Link>
      ) : (
        <div className="flex items-center gap-3 opacity-70">
          <Logo path={null} name={name} />
          <span className="min-w-0">
            <span className="dt-break block font-semibold">{name}</span>
            <span className="block text-sm text-muted">{t("guest.book.unavailable")}</span>
          </span>
        </div>
      )}
      {entry.places.length ? (
        <div className="flex flex-col gap-1" data-testid="book-places">
          <p className="text-sm font-semibold text-muted">{t("guest.book.places")}</p>
          <ul className="divide-y divide-line">
            {entry.places.map((place) => {
              const placeName = nameOf(place.name, entry, locale);
              return (
                <li key={place.slug}>
                  <Link href={screenPath(place.slug)} className="ed-link" data-testid="book-place" data-dt-screen="">
                    <span className="flex min-w-0 items-center gap-2">
                      <Logo path={place.logo} name={placeName} small />
                      <span className="dt-break min-w-0">{placeName}</span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
      <form action={removeFromBook}>
        <input type="hidden" name="slug" value={entry.slug} />
        <button type="submit" className="ed-button w-full" data-variant="soft" data-testid="book-remove" aria-label={t("guest.book.removeName", { name })}>
          {t("guest.book.remove")}
        </button>
      </form>
    </li>
  );
}
