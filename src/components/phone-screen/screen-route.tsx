import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { permanentRedirect } from "next/navigation";

import { LOCALE_COOKIE, localized, pickLocale } from "@/lib/i18n/config";
import { getTranslator } from "@/lib/i18n/translator";
import { getPublicScreen } from "@/lib/public-screen";

import { PanelScreen, PhoneScreen, type PanelTile } from "./phone-screen";
import { StatusScreen } from "./status-screens";

type RouteParams = { slug: string; token?: string; tile?: string };
type SearchParams = Record<string, string | string[] | undefined>;

function screenPath(slug: string, token?: string) {
  return token ? `/p/${slug}/s/${encodeURIComponent(token)}` : `/p/${slug}`;
}

/**
 * Parte dinamica comune alle quattro rotte della schermata pubblica:
 * /p/{slug}, /p/{slug}/i/{tile}, /p/{slug}/s/{token}, /p/{slug}/s/{token}/i/{tile}.
 * Va sempre resa dentro <Suspense> (cacheComponents).
 */
export async function ScreenRoute({
  params,
  searchParams,
}: {
  params: Promise<RouteParams>;
  searchParams: Promise<SearchParams>;
}) {
  const [{ slug, token, tile: tileId }, query, cookieStore, headerList] = await Promise.all([
    params,
    searchParams,
    cookies(),
    headers(),
  ]);

  const data = await getPublicScreen(slug, token ?? null);

  const locale = pickLocale({
    query: query.lang,
    cookie: cookieStore.get(LOCALE_COOKIE)?.value,
    acceptLanguage: headerList.get("accept-language"),
    fallback: data.status === "ok" ? data.profile.defaultLanguage : null,
  });
  const t = await getTranslator(locale);

  if (data.status === "moved") {
    const target = screenPath(data.slug, token) + (tileId ? `/i/${tileId}` : "");
    permanentRedirect(target);
  }
  if (data.status !== "ok") {
    return <StatusScreen kind={data.status} locale={locale} t={t} />;
  }

  const ctx = {
    data,
    locale,
    t,
    basePath: screenPath(data.profile.slug, token),
    query: query.lang === locale ? `?lang=${locale}` : "",
  };

  if (tileId) {
    const tile = data.tiles.find(
      (candidate): candidate is PanelTile =>
        candidate.id === tileId && (candidate.action.kind === "panel" || candidate.action.kind === "wifi"),
    );
    if (!tile) return <StatusScreen kind="not_found" locale={locale} t={t} />;
    return <PanelScreen {...ctx} tile={tile} />;
  }

  return <PhoneScreen {...ctx} />;
}

/** Titolo e indicizzazione della schermata, nella lingua predefinita del profilo. */
export async function screenMetadata(params: Promise<RouteParams>): Promise<Metadata> {
  const { slug, token, tile: tileId } = await params;
  const data = await getPublicScreen(slug, token ?? null);
  if (data.status !== "ok") {
    return { title: "DonkeyTap", robots: { index: false, follow: false } };
  }
  const lang = data.profile.defaultLanguage;
  const name = localized(data.profile.name, lang, lang)?.text ?? "DonkeyTap";
  const tile = tileId ? data.tiles.find((candidate) => candidate.id === tileId) : undefined;
  const tileLabel = tile ? localized(tile.label, lang, lang)?.text : undefined;
  return {
    title: tileLabel ? `${tileLabel} · ${name}` : name,
    description: localized(data.profile.tagline, lang, lang)?.text,
    robots: data.screen.noindex ? { index: false, follow: false } : undefined,
  };
}
