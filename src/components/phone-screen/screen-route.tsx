import type { Metadata } from "next";
import { cookies, headers } from "next/headers";
import { permanentRedirect, redirect } from "next/navigation";

import { LOCALE_COOKIE, localized, pickLocale } from "@/lib/i18n/config";
import { getTranslator } from "@/lib/i18n/translator";
import { getPublicScreen, type PublicScreen } from "@/lib/public-screen";
import { opensPanel } from "@/lib/screen-data";
import { publicEnv } from "@/lib/env";
import QRCode from "qrcode";

import { renderNow, renderOpening } from "./opening-status";
import type { PublicMenu } from "@/lib/menu/menu-data";
import { getPublicMenu } from "@/lib/public-menu";

import { MenuView } from "./menu-view";
import { DesktopAside, FormPanel, PanelScreen, PhoneScreen, tileHasCodes, type PanelTile } from "./phone-screen";
import { turnstileKeys } from "@/lib/signup";
import { StatusScreen } from "./status-screens";
import { isPublicScreenBase, screenPath } from "@/lib/paths";

type RouteParams = { slug: string; tile?: string };
type SearchParams = Record<string, string | string[] | undefined>;

/**
 * Parte dinamica comune alle rotte della schermata pubblica:
 * /{slug} e /{slug}/i/{tile}. Va sempre resa dentro <Suspense>
 * (cacheComponents).
 */
export async function ScreenRoute({
  params,
  searchParams,
}: {
  params: Promise<RouteParams>;
  searchParams: Promise<SearchParams>;
}) {
  const [{ slug, tile: tileId }, query] = await Promise.all([params, searchParams]);
  const data = await getPublicScreen(slug);

  if (data.status === "moved") {
    permanentRedirect(screenPath(data.slug, tileId));
  }
  return renderScreen(data, {
    tileId,
    query,
    basePath: data.status === "ok" ? screenPath(data.profile.slug) : "",
    loadMenu: data.status === "ok" ? (tile) => getPublicMenu(data.profile.slug, tile) : undefined,
  });
}

/**
 * Schermata o scheda di un'icona, con la lingua del visitatore. Usata dalla
 * schermata pubblica e dall'anteprima dell'editor (che passa il suo percorso).
 */
export async function renderScreen(
  data: PublicScreen,
  {
    tileId,
    query,
    basePath,
    loadMenu,
  }: {
    tileId?: string;
    query: SearchParams;
    basePath: string;
    /** Menù di un'icona menu (T4): pubblico o anteprima dell'editor. */
    loadMenu?: (tileId: string) => Promise<PublicMenu | null>;
  },
) {
  const [cookieStore, headerList] = await Promise.all([cookies(), headers()]);

  const locale = pickLocale({
    query: query.lang,
    cookie: cookieStore.get(LOCALE_COOKIE)?.value,
    acceptLanguage: headerList.get("accept-language"),
    fallback: data.status === "ok" ? data.profile.defaultLanguage : null,
  });
  const t = await getTranslator(locale);

  if (data.status !== "ok") {
    return <StatusScreen kind={data.status === "moved" ? "not_found" : data.status} locale={locale} t={t} />;
  }

  const ctx = {
    data,
    locale,
    t,
    basePath,
    query: query.lang === locale ? `?lang=${locale}` : "",
    renderOpening,
    renderNow,
    // Tasto del titolare (T6.1): solo sulla schermata pubblica, mai nell'anteprima.
    owner: isPublicScreenBase(basePath),
  };

  if (tileId) {
    // Menù già online (un QR può puntare a questa icona): si va direttamente là.
    const online = data.tiles.find((candidate) => candidate.id === tileId && candidate.type === "menu" && candidate.action.kind === "external");
    if (online?.action.kind === "external") redirect(online.action.href);
    const tile: PanelTile | undefined = data.tiles.find((candidate) => candidate.id === tileId && opensPanel(candidate));
    if (!tile) return <StatusScreen kind="not_found" locale={locale} t={t} />;
    if (tile.action.kind === "menu") {
      const menu = loadMenu ? await loadMenu(tile.id) : null;
      return <PanelScreen {...ctx} tile={tile} body={<MenuView menu={menu} ctx={ctx} tileId={tile.id} />} />;
    }
    if (tile.action.kind === "form" && isPublicScreenBase(basePath)) {
      const siteKey = turnstileKeys()?.siteKey ?? null;
      return <PanelScreen {...ctx} tile={tile} body={<FormPanel tile={tile} ctx={ctx} siteKey={siteKey} preview={false} />} />;
    }
    return <PanelScreen {...ctx} tile={tile} />;
  }

  // Schermata pubblica (non l'anteprima dell'editor): QR per aprirla sul telefono da un computer.
  if (isPublicScreenBase(basePath)) {
    // Lo stesso indirizzo che il visitatore sta guardando (fino al dominio definitivo, T3).
    const host = headerList.get("host");
    const origin = host && /^[a-z0-9.-]+(:\d+)?$/i.test(host)
      ? `${headerList.get("x-forwarded-proto") === "http" || host.startsWith("localhost") ? "http" : "https"}://${host}`
      : publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
    const url = `${origin}${screenPath(data.profile.slug)}`;
    const qrSvg = await QRCode.toString(url, { type: "svg", margin: 1, errorCorrectionLevel: "M" });
    return <PhoneScreen {...ctx} aside={<DesktopAside ctx={ctx} qrSvg={qrSvg} url={url} />} />;
  }
  return <PhoneScreen {...ctx} />;
}

/** Titolo e indicizzazione della schermata, nella lingua predefinita del profilo. */
export async function screenMetadata(params: Promise<RouteParams>): Promise<Metadata> {
  const { slug, tile: tileId } = await params;
  const data = await getPublicScreen(slug);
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
    // C4: le schede con password o codici non si indicizzano mai.
    // T7: nemmeno le icone con il codice o con un avviso.
    robots: data.screen.noindex || (tile && (tileHasCodes(tile) || tile.coded || tile.warning)) ? { index: false, follow: false } : undefined,
  };
}
