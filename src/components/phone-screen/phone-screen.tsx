import { ArrowLeft, BadgeCheck, Clock, Megaphone } from "lucide-react";
import { io } from "next/cache";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";

import { openingState } from "@/lib/hours";
import { localized, type Locale, type LocalizedText } from "@/lib/i18n/config";
import type { Translator } from "@/lib/i18n/translator";
import type { PublicProfile, PublicScreen, PublicTile } from "@/lib/public-screen";
import { tileColors } from "@/lib/theme/contrast";
import { screenThemeCss } from "@/lib/theme/screen-theme";

import { LanguageSwitcher, OfflineBanner, ShareButton } from "./client-parts";
import { TileIcon } from "./tile-icon";

type OkScreen = Extract<PublicScreen, { status: "ok" }>;

type Ctx = {
  data: OkScreen;
  locale: Locale;
  t: Translator;
  /** Percorso della schermata: /p/{slug} oppure /p/{slug}/s/{token}. */
  basePath: string;
  /** "?lang=xx" se la lingua è stata scelta nell'indirizzo: resta nei link interni. */
  query: string;
};

/** Testo per lingua con l'attributo lang corretto se si ricade su un'altra lingua. */
function Text({ value, ctx, as: Tag = "span", className }: {
  value: LocalizedText | null | undefined;
  ctx: Ctx;
  as?: "span" | "p" | "h1" | "h2";
  className?: string;
}) {
  const result = localized(value, ctx.locale, ctx.data.profile.defaultLanguage);
  if (!result) return null;
  return (
    <Tag className={className} lang={result.lang === ctx.locale ? undefined : result.lang}>
      {result.text}
    </Tag>
  );
}

function plain(value: LocalizedText | null | undefined, ctx: Ctx): string {
  return localized(value, ctx.locale, ctx.data.profile.defaultLanguage)?.text ?? "";
}

/* ------------------------------------------------------------------------ */
/* Contenitore con tema                                                      */
/* ------------------------------------------------------------------------ */

export function ThemedFrame({
  profile,
  locale,
  children,
}: {
  profile: Pick<PublicProfile, "accent" | "tileShape">;
  locale: Locale;
  children: ReactNode;
}) {
  return (
    <div data-screen="" lang={locale} className="dt-screen">
      <style>{screenThemeCss("[data-screen]", profile.accent, profile.tileShape)}</style>
      <div className="dt-phone">{children}</div>
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Intestazione                                                              */
/* ------------------------------------------------------------------------ */

function initials(name: string): string {
  const words = name.replace(/\(.*?\)/g, "").trim().split(/\s+/).filter(Boolean);
  return (words.length > 1 ? `${words[0]?.[0] ?? ""}${words[1]?.[0] ?? ""}` : (words[0] ?? "?").slice(0, 2)).toUpperCase();
}

async function OpeningStatus({ ctx }: { ctx: Ctx }) {
  // L'ora corrente va letta a ogni richiesta, mai nella parte prerenderizzata.
  await io();
  const { profile } = ctx.data;
  const state = openingState(profile.openingHours, profile.timezone);
  if (!state) return null;
  const { t } = ctx;

  let detail: string | null = null;
  if (state.open) {
    detail = t("screen.closesAt", { time: state.closesAt });
  } else if (state.opensAt) {
    const { time, dayOffset, weekday } = state.opensAt;
    if (dayOffset === 0) detail = t("screen.opensToday", { time });
    else if (dayOffset === 1) detail = t("screen.opensTomorrow", { time });
    else {
      // 2026-01-05 era un lunedì: data di riferimento per il nome del giorno.
      const index = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"].indexOf(weekday);
      const day = new Intl.DateTimeFormat(ctx.locale, { weekday: "long", timeZone: "UTC" }).format(
        new Date(Date.UTC(2026, 0, 5 + index)),
      );
      detail = t("screen.opensOn", { day, time });
    }
  }

  return (
    <p className="flex flex-wrap items-center justify-center gap-x-2 text-sm" data-testid="opening-status" data-open={state.open}>
      <span className={`inline-flex items-center gap-1 font-semibold ${state.open ? "text-[var(--dt-open)]" : "text-[var(--dt-closed)]"}`}>
        <Clock aria-hidden="true" className="size-4" />
        {state.open ? t("screen.openNow") : t("screen.closedNow")}
      </span>
      {detail ? <span className="text-[var(--dt-muted)]">· {detail}</span> : null}
    </p>
  );
}

function Header({ ctx }: { ctx: Ctx }) {
  const { profile } = ctx.data;
  const name = plain(profile.name, ctx);
  const languages = profile.languages.includes(ctx.locale) ? profile.languages : [ctx.locale, ...profile.languages];

  return (
    <header className="relative">
      <div aria-hidden="true" className="dt-cover" />
      <div className="absolute end-3 top-3">
        {languages.length > 1 ? (
          <LanguageSwitcher
            current={ctx.locale}
            options={languages}
            labels={{ language: ctx.t("screen.language"), change: ctx.t("screen.change") }}
          />
        ) : null}
      </div>
      <div className="-mt-11 flex flex-col items-center gap-2 px-4 text-center">
        <div aria-hidden="true" className="dt-logo">
          {initials(name)}
        </div>
        <h1 className="dt-break text-2xl font-bold leading-tight" data-testid="profile-name">
          <Text value={profile.name} ctx={ctx} />
          {profile.verified ? (
            <BadgeCheck
              role="img"
              aria-label={ctx.t("screen.verified")}
              className="ms-1 inline size-5 align-[-2px] text-[var(--dt-accent-text)]"
            />
          ) : null}
        </h1>
        <Text value={profile.tagline} ctx={ctx} as="p" className="dt-break text-[var(--dt-muted)]" />
        {profile.openingHours ? (
          <Suspense fallback={<p className="h-5" />}>
            <OpeningStatus ctx={ctx} />
          </Suspense>
        ) : null}
      </div>
    </header>
  );
}

/* ------------------------------------------------------------------------ */
/* Widget: avviso di testo                                                   */
/* ------------------------------------------------------------------------ */

function Notice({ ctx }: { ctx: Ctx }) {
  const notice = ctx.data.screen.notice;
  if (!notice || !localized(notice, ctx.locale, ctx.data.profile.defaultLanguage)) return null;
  return (
    <section aria-label={ctx.t("screen.notice")} className="dt-card mx-4 flex gap-3 p-4" data-testid="notice">
      <Megaphone aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-[var(--dt-accent-text)]" />
      <Text value={notice} ctx={ctx} as="p" className="dt-break" />
    </section>
  );
}

/* ------------------------------------------------------------------------ */
/* Griglia di icone                                                          */
/* ------------------------------------------------------------------------ */

function tileHref(tile: PublicTile, ctx: Ctx): { href: string; external: boolean } {
  switch (tile.action.kind) {
    case "panel":
      return { href: `${ctx.basePath}/i/${tile.id}${ctx.query}`, external: false };
    case "file":
      return { href: tile.action.href, external: true };
    case "external":
      return { href: tile.action.href, external: !tile.action.href.startsWith("tel:") && !tile.action.href.startsWith("mailto:") };
  }
}

function TileGlyph({ tile, accent }: { tile: PublicTile; accent: string }) {
  const colors = tileColors(tile.color ?? accent);
  return (
    <span className="dt-tile-glyph" style={{ background: colors.background, color: colors.ink }}>
      <TileIcon name={tile.icon} className="size-7" />
    </span>
  );
}

function Tile({ tile, ctx }: { tile: PublicTile; ctx: Ctx }) {
  const { href, external } = tileHref(tile, ctx);
  const label = <Text value={tile.label} ctx={ctx} className="dt-tile-label" />;
  const content = (
    <>
      <TileGlyph tile={tile} accent={ctx.data.profile.accent} />
      {label}
      {external ? <span className="sr-only"> ({ctx.t("screen.newWindow")})</span> : null}
    </>
  );

  return (
    <li>
      {external ? (
        <a href={href} target="_blank" rel="noopener noreferrer" className="dt-tile" data-tile-type={tile.type}>
          {content}
        </a>
      ) : tile.action.kind === "panel" ? (
        <Link href={href} className="dt-tile" data-tile-type={tile.type}>
          {content}
        </Link>
      ) : (
        <a href={href} className="dt-tile" data-tile-type={tile.type}>
          {content}
        </a>
      )}
    </li>
  );
}

function TileGrid({ ctx }: { ctx: Ctx }) {
  const { tiles } = ctx.data;
  if (tiles.length === 0) {
    return (
      <section className="dt-card mx-4 p-6 text-center" data-testid="empty-state">
        <h2 className="text-lg font-semibold">{ctx.t("screen.emptyTitle")}</h2>
        <p className="mt-1 text-[var(--dt-muted)]">{ctx.t("screen.emptyBody")}</p>
      </section>
    );
  }
  return (
    <nav aria-label={ctx.t("screen.tiles")} className="px-3">
      <ul className="dt-grid" data-testid="tile-grid">
        {tiles.map((tile) => (
          <Tile key={tile.id} tile={tile} ctx={ctx} />
        ))}
      </ul>
    </nav>
  );
}

/* ------------------------------------------------------------------------ */
/* Barra fissa in basso: al massimo 3 azioni del titolare + Condividi        */
/* ------------------------------------------------------------------------ */

function ActionBar({ ctx }: { ctx: Ctx }) {
  const actions = ctx.data.tiles.filter((tile) => tile.inActionBar && tile.action.kind === "external").slice(0, 3);
  return (
    <nav aria-label={ctx.t("screen.actions")} className="dt-action-bar" data-testid="action-bar">
      <ul className="flex">
        {actions.map((tile) => {
          const { href, external } = tileHref(tile, ctx);
          return (
            <li key={tile.id} className="flex-1">
              <a
                href={href}
                className="dt-action"
                data-testid={`action-${tile.contactKind ?? tile.type}`}
                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              >
                <TileIcon name={tile.icon} className="size-6" />
                <Text value={tile.label} ctx={ctx} className="dt-action-label" />
              </a>
            </li>
          );
        })}
        <li className="relative flex-1">
          <ShareButton
            title={plain(ctx.data.profile.name, ctx)}
            labels={{
              share: ctx.t("screen.share"),
              copied: ctx.t("screen.linkCopied"),
              failed: ctx.t("screen.shareFailed"),
            }}
          />
        </li>
      </ul>
    </nav>
  );
}

/* ------------------------------------------------------------------------ */
/* Schermata e pannello                                                      */
/* ------------------------------------------------------------------------ */

export function PhoneScreen(ctx: Ctx) {
  return (
    <ThemedFrame profile={ctx.data.profile} locale={ctx.locale}>
      <OfflineBanner message={ctx.t("screen.offline")} />
      <main className="flex flex-1 flex-col gap-5 pb-28">
        <Header ctx={ctx} />
        <Notice ctx={ctx} />
        <TileGrid ctx={ctx} />
      </main>
      <ActionBar ctx={ctx} />
    </ThemedFrame>
  );
}

export function PanelScreen({ tile, ...ctx }: Ctx & { tile: PublicTile & { action: { kind: "panel" } } }) {
  return (
    <ThemedFrame profile={ctx.data.profile} locale={ctx.locale}>
      <OfflineBanner message={ctx.t("screen.offline")} />
      <main className="flex flex-1 flex-col pb-28">
        <div className="sticky top-0 z-10 flex items-center gap-1 border-b border-[var(--dt-line)] bg-[var(--dt-bg)] px-1">
          <Link href={`${ctx.basePath}${ctx.query}`} className="dt-back" data-testid="panel-back">
            <ArrowLeft aria-hidden="true" className="size-5" />
            <span>{ctx.t("screen.back")}</span>
          </Link>
          <span className="dt-break min-w-0 flex-1 truncate pe-3 text-end text-sm text-[var(--dt-muted)]">
            {plain(ctx.data.profile.name, ctx)}
          </span>
        </div>
        <article className="flex flex-col gap-4 p-4">
          <div className="flex items-center gap-3">
            <TileGlyph tile={tile} accent={ctx.data.profile.accent} />
            <Text value={tile.label} ctx={ctx} as="h1" className="dt-break text-2xl font-bold" />
          </div>
          <Text value={tile.action.body} ctx={ctx} as="p" className="dt-card dt-break whitespace-pre-line p-4 leading-relaxed" />
        </article>
      </main>
      <ActionBar ctx={ctx} />
    </ThemedFrame>
  );
}
