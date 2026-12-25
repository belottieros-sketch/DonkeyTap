import { ArrowLeft, BadgeCheck, Clock, Copy, Megaphone } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";

import { openingState } from "@/lib/hours";
import { localized, type Locale, type LocalizedText } from "@/lib/i18n/config";
import type { Translator } from "@/lib/i18n/translator";
import { CHECK_KEYS, type OwnerLabels, type OwnerPanel } from "@/lib/owner";
import { folderTiles, logoUrl, opensPanel, topTiles, type PublicProfile, type PublicScreen, type PublicTile } from "@/lib/screen-data";
import { EMBED_NAMES } from "@/lib/tiles/embed";
import { eventKindOf } from "@/lib/qr";
import { screenThemeCss } from "@/lib/theme/screen-theme";
import { hasCodeBlocks } from "@/lib/tiles/blocks";

import { BlocksView, openingDetail } from "./blocks-view";
import { CodesProvider, PinGate, SecretCopy, SecretText } from "./codes";
import { BrandSplash, EventBeacon, OfflineBanner, PageScroller, SaveButton, ShareButton } from "./client-parts";
import { OwnerSlot } from "./owner-slot";
import { ContentGate, EmbedFrame, FolderTile, TileCodeGate, type WarningLabels } from "./t7-parts";
import { FormView } from "./form-view";
import { TileGradients, TileIcon } from "./tile-icon";
import { isPublicScreenBase, isScreenHref, screenPath, shortPath } from "@/lib/paths";

/*
 * Schermata pubblica, stile Vetro (T1.5, docs/PIANO-GRAFICA.md):
 * foto di sfondo a tutto schermo, riquadro del profilo in vetro, griglia 4×6
 * da sfogliare a pagine, barra in basso in vetro. Di giorno le icone nostre
 * sono a colori su piastrella bianca; di notte piastrelle e vetro sono scuri.
 */

/*
 * Componente "isomorfo": nessuna API solo server, così l'anteprima dal vivo
 * dell'editor lo usa anche nel browser (live-phone.tsx). Le parti che
 * dipendono dal server arrivano da fuori: `renderOpening` (ora corrente letta
 * a ogni richiesta) e `aside` (QR della pagina da PC).
 */

export type OkScreen = Extract<PublicScreen, { status: "ok" }>;

export type Ctx = {
  data: OkScreen;
  locale: Locale;
  t: Translator;
  /** Percorso della schermata: /{slug}, o l'anteprima dell'editor. */
  basePath: string;
  /** "?lang=xx" se la lingua è stata scelta nell'indirizzo: resta nei link interni. */
  query: string;
  /** Stato aperto/chiuso; senza, si calcola subito (anteprima nel browser). */
  renderOpening?: (ctx: Ctx) => ReactNode;
  /** Parti che dipendono dall'ora (blocchi orari e calendario); senza, si calcolano subito. */
  renderNow?: (render: () => ReactNode, fallback: ReactNode) => ReactNode;
  /** Pannello accanto al telefono sugli schermi larghi (schermata pubblica). */
  aside?: ReactNode;
  /** Livello dei titoli: h2 quando la schermata è un esempio dentro un'altra pagina (sito, fase 4). */
  heading?: "h1" | "h2";
  /** Schermata pubblica: il titolare collegato vede il suo tasto nella barra (T6.1). */
  owner?: boolean;
  /** Telefono d'esempio del sito: il tasto del titolare con un pannello finto. */
  demoOwner?: OwnerPanel;
};

/** Testo per lingua con l'attributo lang corretto se si ricade su un'altra lingua. */
export function Text({ value, ctx, as: Tag = "span", className }: {
  value: LocalizedText | null | undefined;
  ctx: Ctx;
  as?: "span" | "p" | "h1" | "h2" | "h3";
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

export function plain(value: LocalizedText | null | undefined, ctx: Ctx): string {
  return localized(value, ctx.locale, ctx.data.profile.defaultLanguage)?.text ?? "";
}

/* ------------------------------------------------------------------------ */
/* Contenitore con tema e sfondo                                             */
/* ------------------------------------------------------------------------ */

/**
 * `wall`: foto di sfondo della schermata principale ("accent": gradiente del
 * colore del tema). Senza (pannelli, pagine di stato) la schermata usa le
 * superfici chiare o scure del tema.
 */
export function ThemedFrame({
  profile,
  locale,
  wall,
  children,
}: {
  profile: Pick<PublicProfile, "accent" | "tileShape">;
  locale: Locale;
  wall?: PublicProfile["background"] | "accent";
  children: ReactNode;
}) {
  const tone = wall === undefined || wall === null ? undefined : wall === "accent" ? "dark" : wall.tone;
  return (
    <div data-screen="" lang={locale} className="dt-screen">
      <style>{screenThemeCss("[data-screen]", profile.accent, profile.tileShape)}</style>
      <div className="dt-phone" data-tone={tone}>
        {wall === undefined || wall === null ? null : (
          <div aria-hidden="true" className="dt-wall" data-testid="wall">
            {wall === "accent" ? null : (
              // Immagine statica già ridimensionata (WebP, max 828 px): niente next/image.
              // eslint-disable-next-line @next/next/no-img-element
              <img src={wall.image} alt="" fetchPriority="high" decoding="async" />
            )}
          </div>
        )}
        <TileGradients />
        {children}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------------ */
/* Riquadro del profilo (widget) e avviso                                    */
/* ------------------------------------------------------------------------ */

function initials(name: string): string {
  const words = name.replace(/\(.*?\)/g, "").trim().split(/\s+/).filter(Boolean);
  return (words.length > 1 ? `${words[0]?.[0] ?? ""}${words[1]?.[0] ?? ""}` : (words[0] ?? "?").slice(0, 2)).toUpperCase();
}

/** Stato aperto/chiuso adesso. Sul server va reso dopo io() (opening-status.tsx). */
export function OpeningStatus({ ctx }: { ctx: Ctx }) {
  const { profile } = ctx.data;
  const state = openingState(profile.openingHours, profile.timezone);
  if (!state) return null;
  const { t } = ctx;

  const detail = openingDetail(state, ctx);

  return (
    <p className="dt-status" data-testid="opening-status" data-open={state.open}>
      <span className="dt-status-state">
        <Clock aria-hidden="true" className="size-3.5" />
        {state.open ? t("screen.openNow") : t("screen.closedNow")}
      </span>
      {detail ? <span className="dt-on-muted">· {detail}</span> : null}
    </p>
  );
}

function Widget({ ctx }: { ctx: Ctx }) {
  const { profile } = ctx.data;
  const name = plain(profile.name, ctx);
  const Heading = ctx.heading ?? "h1";
  return (
    <header className="dt-widget dt-glass">
      {profile.logo ? (
        // eslint-disable-next-line @next/next/no-img-element -- logo già ridotto a 512 px dall'editor
        <img src={logoUrl(profile.logo) ?? ""} alt="" className="dt-logo dt-logo-image" data-testid="profile-logo" />
      ) : (
        <div aria-hidden="true" className="dt-logo">
          {initials(name)}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <Heading className="dt-break text-lg font-bold leading-tight" data-testid="profile-name">
          <Text value={profile.name} ctx={ctx} />
          {profile.verified ? (
            <BadgeCheck role="img" aria-label={ctx.t("screen.verified")} className="ms-1 inline size-[18px] align-[-3px]" />
          ) : null}
        </Heading>
        <Text value={profile.tagline} ctx={ctx} as="p" className="dt-break dt-on-muted mt-0.5 line-clamp-1 text-[13px] leading-snug" />
        {profile.showcase ? (
          <p className="mt-0.5">
            <Link href={`${screenPath(profile.showcase.slug)}${ctx.query}`} className="dt-showcase dt-break" data-testid="showcase-link">
              {ctx.t("screen.showcaseOf", { name: plain(profile.showcase.name, ctx) })}
            </Link>
          </p>
        ) : null}
        {profile.openingHours ? (ctx.renderOpening ? ctx.renderOpening(ctx) : <OpeningStatus ctx={ctx} />) : null}
      </div>
    </header>
  );
}

function hasNotice(ctx: Ctx): boolean {
  return Boolean(localized(ctx.data.screen.notice, ctx.locale, ctx.data.profile.defaultLanguage));
}

function Notice({ ctx }: { ctx: Ctx }) {
  if (!hasNotice(ctx)) return null;
  return (
    <section aria-label={ctx.t("screen.notice")} className="dt-glass dt-notice" data-testid="notice">
      <Megaphone aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
      <Text value={ctx.data.screen.notice} ctx={ctx} as="p" className="dt-break" />
    </section>
  );
}

/* ------------------------------------------------------------------------ */
/* Icone                                                                     */
/* ------------------------------------------------------------------------ */

function tileHref(tile: PublicTile, ctx: Ctx): { href: string; external: boolean } {
  // Schede, contenuti incorporati, icone con il codice o con un avviso (T7): nella loro scheda.
  if (opensPanel(tile)) return { href: `${ctx.basePath}/i/${tile.id}${ctx.query}`, external: false };
  switch (tile.action.kind) {
    case "file":
      return { href: tile.action.href, external: true };
    case "external": {
      const href = tile.action.href;
      // Schermata DonkeyTap (G1): nella stessa finestra, con la lingua scelta.
      if (isScreenHref(href)) return { href: `${shortPath(href)}${ctx.query}`, external: false };
      return { href, external: !href.startsWith("tel:") && !href.startsWith("mailto:") };
    }
    default:
      return { href: `${ctx.basePath}/i/${tile.id}${ctx.query}`, external: false };
  }
}

/**
 * Disegno dell'icona: logo del servizio come l'icona ufficiale della sua app
 * (fondo, colore e dimensione dalla tabella link_services), oppure icona
 * nostra a colori su piastrella chiara (scura di notte).
 */
function Glyph({ tile, small = false, mini = false, ctx }: { tile: PublicTile; small?: boolean; mini?: boolean; ctx?: Ctx }) {
  const size = mini ? "dt-glyph dt-glyph-mini" : small ? "dt-glyph dt-glyph-sm" : "dt-glyph";
  // L1: la cartella mostra in piccolo le sue prime quattro icone, come quelle del telefono.
  if (tile.action.kind === "folder" && ctx && !mini) {
    const inside = folderTiles(ctx.data.tiles, tile.id).slice(0, 4);
    return (
      <span className={`${size} dt-glyph-folder`}>
        {inside.map((child) => (
          <Glyph key={child.id} tile={child} mini />
        ))}
      </span>
    );
  }
  const service = tile.service;
  // Marchio senza file ufficiale (icon null): icona nostra, come le altre.
  if (service?.icon) {
    const side = `${Math.round(service.scale * 100)}%`;
    return (
      <span
        className={`${size} dt-glyph-brand`}
        data-night={service.night}
        data-service={service.key}
        style={{ background: service.background }}
      >
        <picture>
          {service.iconDark ? <source media="(prefers-color-scheme: dark)" srcSet={service.iconDark} /> : null}
          {/* File statici piccoli (SVG o PNG fino a 200 px): niente next/image. */}
          <img src={service.icon} alt="" decoding="async" style={{ width: side, height: side }} />
        </picture>
      </span>
    );
  }
  return (
    <span className={`${size} dt-glyph-own`}>
      <TileIcon name={tile.icon} colored className="dt-glyph-svg" />
    </span>
  );
}

/** Attributi per il conteggio dei tocchi (R5), letti da EventBeacon. */
export function ev(kind: string, tileId?: string) {
  return { "data-ev": kind, ...(tileId ? { "data-ev-tile": tileId } : {}) };
}

function warningLabels(ctx: Ctx, kind: "adult" | "sensitive"): WarningLabels {
  return {
    title: ctx.t(`screen.warning.${kind}Title`),
    body: ctx.t(`screen.warning.${kind}Body`),
    yes: ctx.t(`screen.warning.${kind}Yes`),
    no: ctx.t("screen.warning.no"),
  };
}

function Tile({ tile, ctx }: { tile: PublicTile; ctx: Ctx }) {
  const label = <Text value={tile.label} ctx={ctx} className="dt-tile-label" />;
  if (tile.action.kind === "folder") {
    const items = folderTiles(ctx.data.tiles, tile.id).map((child) => ({ key: child.id, node: <Tile tile={child} ctx={ctx} /> }));
    return (
      <FolderTile
        title={plain(tile.label, ctx)}
        glyph={<Glyph tile={tile} ctx={ctx} />}
        label={label}
        items={items}
        highlight={tile.highlight}
        warning={
          tile.warning ? (
            <ContentGate storageKey={`${ctx.data.profile.slug}:${tile.id}`} labels={warningLabels(ctx, tile.warning)}>
              <ul className="dt-grid dt-folder-grid">
                {items.map((item) => (
                  <li key={item.key}>{item.node}</li>
                ))}
              </ul>
            </ContentGate>
          ) : undefined
        }
        labels={{ close: ctx.t("screen.close"), open: ctx.t("screen.folderOpen") }}
      />
    );
  }

  const { href, external } = tileHref(tile, ctx);
  const count = ev(eventKindOf(tile), tile.id);
  const attrs = { className: "dt-tile", "data-tile-type": tile.type, "data-highlight": tile.highlight ?? undefined, ...count };
  const content = (
    <>
      <Glyph tile={tile} />
      {label}
      {external ? <span className="sr-only"> ({ctx.t("screen.newWindow")})</span> : null}
    </>
  );

  if (external) {
    return (
      <a href={href} target="_blank" rel="noopener noreferrer" {...attrs}>
        {content}
      </a>
    );
  }
  if (opensPanel(tile) || isScreenHref(href) || href.startsWith(ctx.basePath)) {
    return (
      <Link href={href} {...attrs}>
        {content}
      </Link>
    );
  }
  return (
    <a href={href} {...attrs}>
      {content}
    </a>
  );
}

/**
 * Griglia a pagine: la prima con il riquadro del profilo (e l'avviso). Le
 * righe per pagina (6, o 5 sugli schermi bassi) le sceglie PageScroller.
 */
function Pages({ ctx }: { ctx: Ctx }) {
  return (
    <PageScroller
      labels={{
        pages: ctx.t("screen.pages"),
        tiles: ctx.t("screen.tiles"),
        page: ctx.t("screen.page", { page: "{page}", total: "{total}" }),
      }}
      head={
        <>
          <Widget ctx={ctx} />
          <Notice ctx={ctx} />
        </>
      }
      empty={
        <div className="dt-glass dt-empty" data-testid="empty-state">
          <h2 className="text-lg font-semibold">{ctx.t("screen.emptyTitle")}</h2>
          <p className="dt-on-muted mt-1">{ctx.t("screen.emptyBody")}</p>
        </div>
      }
      tiles={topTiles(ctx.data.tiles).map((tile) => ({
        key: tile.id,
        size: tile.highlight === "large" ? 2 : 1,
        node: <Tile tile={tile} ctx={ctx} />,
      }))}
    />
  );
}

/* ------------------------------------------------------------------------ */
/* Barra fissa in basso: al massimo 3 azioni del titolare + Condividi        */
/* ------------------------------------------------------------------------ */

/* ------------------------------------------------------------------------ */
/* Marchio DonkeyTap (versione gratuita)                                     */
/* ------------------------------------------------------------------------ */

/** Logo DONKEY LAB · Digital Tap: chiaro sulle foto chiare, negativo sulle scure e di notte. */
function BrandLogo({ className }: { className: string }) {
  return (
    <>
      {/* SVG statici del marchio: niente next/image. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/donkeytap.svg" alt="" className={`${className} dt-logo-on-light`} />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/donkeytap-negativo.svg" alt="" className={`${className} dt-logo-on-dark`} />
    </>
  );
}

/** Fascia sopra la barra: porta a "Crea la tua pagina". */
function BrandStrip({ ctx }: { ctx: Ctx }) {
  return (
    <a
      href={`/crea?lang=${ctx.locale}`}
      className="dt-brand dt-glass dt-brand-docked"
      aria-label={ctx.t("screen.brand")}
      data-testid="brand-strip"
    >
      <BrandLogo className="dt-brand-logo" />
    </a>
  );
}

// Prima del disegno: avvio solo alla prima apertura della sessione.
const SPLASH_GATE =
  "try{var d=document.documentElement,s=sessionStorage;if(s.getItem('dt_splash')){d.dataset.dtSplash='off'}else{s.setItem('dt_splash','1');d.dataset.dtSplash='on'}}catch(e){}";

function BrandSplashGate() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: SPLASH_GATE }} />
      <BrandSplash>
        <BrandLogo className="dt-splash-logo" />
      </BrandSplash>
    </>
  );
}

function OwnGlyph({ name }: { name: string }) {
  return (
    <span className="dt-glyph dt-glyph-sm dt-glyph-own">
      <TileIcon name={name} colored className="dt-glyph-svg" />
    </span>
  );
}

/** Barra scelta dal titolare: contatti segnati, poi Salva e Condividi; al massimo 4 azioni. */
function ActionBar({ ctx }: { ctx: Ctx }) {
  const { bar } = ctx.data.profile;
  const slots = 4 - (bar.save ? 1 : 0) - (bar.share ? 1 : 0);
  const actions = ctx.data.tiles.filter((tile) => tile.inActionBar && !tile.parentId && tile.action.kind === "external").slice(0, slots);
  // Ordine dei posti: il tasto del titolare (T6.1) va in mezzo, tra i posti pari.
  const count = actions.length + (bar.save ? 1 : 0) + (bar.share ? 1 : 0);
  const slot = (index: number) => ({ order: index * 2 });
  return (
    <nav aria-label={ctx.t("screen.actions")} className="dt-action-bar" data-testid="action-bar">
      {ctx.data.branding ? <BrandStrip ctx={ctx} /> : null}
      <ul className="dt-dock dt-glass">
        {actions.map((tile) => {
          const { href, external } = tileHref(tile, ctx);
          return (
            <li key={tile.id} className="min-w-0 flex-1" style={slot(actions.indexOf(tile))}>
              <a
                href={href}
                className="dt-action"
                data-testid={`action-${tile.contactKind ?? tile.type}`}
                {...ev(eventKindOf(tile), tile.id)}
                {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              >
                <Glyph tile={tile} small />
                <Text value={tile.label} ctx={ctx} className="dt-action-label" />
              </a>
            </li>
          );
        })}
        {bar.save ? (
          <li className="min-w-0 flex-1" style={slot(actions.length)}>
            <SaveButton
              icon={<OwnGlyph name="user-plus" />}
              phoneIcon={<OwnGlyph name="contact" />}
              appIcon={<OwnGlyph name="star" />}
              vcardHref={`${screenPath(ctx.data.profile.slug)}/contatto?lang=${ctx.locale}`}
              appHref={`/rubrica?salva=${ctx.data.profile.slug}`}
              reportHref={`${screenPath(ctx.data.profile.slug)}/segnala?lang=${ctx.locale}`}
              labels={{
                save: ctx.t("screen.save"),
                title: ctx.t("screen.saveTitle", { name: plain(ctx.data.profile.name, ctx) }),
                close: ctx.t("screen.close"),
                phone: ctx.t("screen.savePhone"),
                phoneHint: ctx.t("screen.savePhoneHint"),
                app: ctx.t("screen.saveApp"),
                appHint: ctx.t("screen.saveAppHint"),
                report: ctx.t("report.title"),
              }}
            />
          </li>
        ) : null}
        {bar.share ? (
          <li className="relative min-w-0 flex-1" style={slot(count - 1)}>
            <ShareButton
              title={plain(ctx.data.profile.name, ctx)}
              path={screenPath(ctx.data.profile.slug)}
              icon={<OwnGlyph name="share-2" />}
              labels={{
                share: ctx.t("screen.share"),
                title: ctx.t("screen.shareTitle", { name: plain(ctx.data.profile.name, ctx) }),
                close: ctx.t("screen.close"),
                qrHint: ctx.t("screen.shareQrHint"),
                whatsapp: "WhatsApp",
                telegram: "Telegram",
                email: ctx.t("screen.shareEmail"),
                sms: ctx.t("screen.shareSms"),
                copy: ctx.t("screen.shareCopy"),
                copied: ctx.t("screen.linkCopied"),
                more: ctx.t("screen.shareMore"),
                failed: ctx.t("screen.shareFailed"),
              }}
            />
          </li>
        ) : null}
        {ctx.owner || ctx.demoOwner ? (
          <OwnerSlot slug={ctx.data.profile.slug} order={Math.floor(count / 2) * 2 - 1} labels={ownerLabels(ctx)} demo={ctx.demoOwner} pad={count % 2 === 1} />
        ) : null}
      </ul>
    </nav>
  );
}

function ownerLabels(ctx: Ctx): OwnerLabels {
  const checks = Object.fromEntries(CHECK_KEYS.map((key) => [key, ctx.t(`owner.checks.${key}`)])) as OwnerLabels["checks"];
  return {
    open: ctx.t("owner.open"),
    title: ctx.t("owner.title"),
    close: ctx.t("screen.close"),
    start: ctx.t("owner.start"),
    week: ctx.t("owner.week", { scan: "{scan}", taps: "{taps}" }),
    edit: ctx.t("owner.edit"),
    tiles: ctx.t("owner.tiles"),
    stats: ctx.t("owner.stats"),
    requests: ctx.t("owner.requests"),
    qr: ctx.t("owner.qr"),
    pages: ctx.t("owner.pages"),
    checks,
  };
}

/* ------------------------------------------------------------------------ */
/* Schermata e pannello                                                      */
/* ------------------------------------------------------------------------ */

/**
 * Margine in alto. Niente selettore di lingua (decisione di Eros del
 * 2026-12-24): la schermata parla la lingua del telefono; chi vuole un'altra
 * lingua la sceglie in Rubrica o Account (cookie dt_lang) o con ?lang=xx.
 */
function TopBar() {
  return <div className="h-3" />;
}

/**
 * Schermata pubblica su un computer (versione A, docs/PIANO-WEB.md): sfondo
 * sfocato a tutto schermo e, accanto al telefono, il QR per aprirla sul
 * telefono. Sotto i 1024 px non si vede. Il QR porta a /{slug}: non è il
 * QR permanente da stampare (T3).
 */
export function DesktopAside({ ctx, qrSvg, url }: { ctx: Ctx; qrSvg: string; url: string }) {
  const wall = ctx.data.profile.background;
  return (
    <>
      <div aria-hidden="true" className="dt-backdrop" data-testid="desktop-backdrop">
        {wall ? (
          // eslint-disable-next-line @next/next/no-img-element -- stessa immagine dello sfondo, già ridotta
          <img src={wall.image} alt="" decoding="async" />
        ) : null}
      </div>
      <aside className="dt-desktop-card" data-testid="desktop-qr">
        <p className="text-lg font-bold leading-tight">{ctx.t("screen.openOnPhone")}</p>
        {/* SVG generato sul server dalla libreria qrcode, da un indirizzo nostro. */}
        <div className="dt-desktop-qr" role="img" aria-label={url} dangerouslySetInnerHTML={{ __html: qrSvg }} />
        <p className="text-sm leading-snug">{ctx.t("screen.openOnPhoneHint")}</p>
        <p className="text-xs font-semibold opacity-70 [overflow-wrap:anywhere]">{url.replace(/^https?:\/\//, "")}</p>
      </aside>
    </>
  );
}

/** L4: avviso sopra tutta la pagina, solo per i visitatori (non nell'anteprima). */
function ProfileWarning({ ctx }: { ctx: Ctx }) {
  const kind = ctx.data.profile.contentWarning;
  if (!kind || !isPublicScreenBase(ctx.basePath)) return null;
  return <ContentGate overlay storageKey={ctx.data.profile.slug} labels={warningLabels(ctx, kind)} />;
}

export function PhoneScreen(ctx: Ctx) {
  const { profile } = ctx.data;
  return (
    <ThemedFrame profile={profile} locale={ctx.locale} wall={profile.background ?? "accent"}>
      {/* Avvio col logo solo sulla schermata pubblica, non nell'anteprima dell'editor. */}
      {ctx.data.branding && isPublicScreenBase(ctx.basePath) ? <BrandSplashGate /> : null}
      <OfflineBanner message={ctx.t("screen.offline")} />
      {isPublicScreenBase(ctx.basePath) ? <EventBeacon slug={ctx.data.profile.slug} /> : null}
      <TopBar />
      <main className="dt-main" data-branding={ctx.data.branding || undefined}>
        <Pages ctx={ctx} />
      </main>
      <ActionBar ctx={ctx} />
      {ctx.aside}
      <ProfileWarning ctx={ctx} />
    </ThemedFrame>
  );
}

/** Icona che si apre nella sua scheda (opensPanel). */
export type PanelTile = PublicTile;

function PanelButtons({ tile, ctx }: { tile: PanelTile; ctx: Ctx }) {
  if (tile.action.kind !== "panel" || tile.action.buttons.length === 0) return null;
  return (
    <div className="flex flex-col gap-2" data-testid="panel-buttons">
      {tile.action.buttons.map((button, i) => {
        const internal = isScreenHref(button.href);
        const phoneOrMail = button.href.startsWith("tel:") || button.href.startsWith("mailto:");
        const label = <Text value={button.label} ctx={ctx} />;
        const count = ev(button.href.startsWith("tel:") ? "call" : button.href.startsWith("mailto:") ? "email" : "link", tile.id);
        return internal ? (
          <Link key={i} href={`${shortPath(button.href)}${ctx.query}`} className="dt-button" data-variant={i ? "soft" : undefined} {...count}>
            {label}
          </Link>
        ) : (
          <a
            key={i}
            href={button.href}
            className="dt-button"
            data-variant={i ? "soft" : undefined}
            {...count}
            {...(phoneOrMail ? {} : { target: "_blank", rel: "noopener noreferrer" })}
          >
            {label}
            {phoneOrMail ? null : <span className="sr-only"> ({ctx.t("screen.newWindow")})</span>}
          </a>
        );
      })}
    </div>
  );
}

/** Wi-Fi (C4): rete e password con "Copia la password" e i passaggi per collegarsi. */
function WifiCard({ tile, ctx }: { tile: PanelTile; ctx: Ctx }) {
  if (tile.action.kind !== "wifi") return null;
  const { ssid, password, security } = tile.action;
  return (
    <div className="flex flex-col gap-3" data-testid="wifi-card">
      <dl className="dt-card">
        <div className="dt-wifi-row">
          <dt className="text-[var(--dt-muted)]">{ctx.t("wifi.network")}</dt>
          <dd className="dt-break text-end font-semibold" data-testid="wifi-ssid">{ssid}</dd>
        </div>
        <div className="dt-wifi-row">
          <dt className="text-[var(--dt-muted)]">{ctx.t("wifi.password")}</dt>
          <dd className="dt-break text-end font-semibold" data-testid="wifi-password">
            {security === "nopass" ? ctx.t("wifi.open") : <SecretText value={password} tileId={tile.id} />}
          </dd>
        </div>
      </dl>
      {security === "nopass" ? null : (
        <SecretCopy
          value={password}
          tileId={tile.id}
          icon={<Copy aria-hidden="true" className="size-5" />}
          labels={{ copy: ctx.t("wifi.copy"), copied: ctx.t("wifi.copied"), failed: ctx.t("wifi.copyFailed") }}
          testId="wifi-copy"
        />
      )}
      <ol className="list-decimal space-y-1.5 ps-5 leading-relaxed">
        {security === "nopass" ? null : <li>{ctx.t("wifi.step1")}</li>}
        <li>{ctx.t("wifi.step2")}</li>
        <li>{ctx.t(security === "nopass" ? "wifi.step3Open" : "wifi.step3", { ssid })}</li>
      </ol>
    </div>
  );
}

/** La scheda ha segreti che il PIN nasconde (password del Wi-Fi o blocchi Codice)? */
export function tileHasCodes(tile: PublicTile): boolean {
  if (tile.action.kind === "wifi") return tile.action.security !== "nopass";
  if (tile.action.kind === "panel") return hasCodeBlocks(tile.action.blocks);
  return false;
}

function PinGateFor({ ctx }: { ctx: Ctx }) {
  return (
    <PinGate
      labels={{
        title: ctx.t("screen.pin.title"),
        hint: ctx.t("screen.pin.hint"),
        pin: ctx.t("screen.pin.label"),
        submit: ctx.t("screen.pin.submit"),
        wrong: ctx.t("screen.pin.wrong"),
        wait: ctx.t("screen.pin.wait"),
        error: ctx.t("screen.pin.error"),
        remember: ctx.t("screen.pin.remember"),
      }}
    />
  );
}

/** Pulsante Apri per un link o un file aperto dalla sua scheda (avviso o codice, T7). */
function OpenButton({ tile, ctx }: { tile: PublicTile; ctx: Ctx }) {
  const action = tile.action;
  if (action.kind !== "external" && action.kind !== "file") return null;
  const href = action.href;
  const internal = isScreenHref(href);
  const phoneOrMail = href.startsWith("tel:") || href.startsWith("mailto:");
  const count = ev(eventKindOf({ ...tile, coded: false, warning: null }), tile.id);
  return internal ? (
    <Link href={`${shortPath(href)}${ctx.query}`} className="dt-button" data-testid="panel-open" {...count}>
      {ctx.t("screen.openLink")}
    </Link>
  ) : (
    <a
      href={href}
      className="dt-button"
      data-testid="panel-open"
      {...count}
      {...(phoneOrMail ? {} : { target: "_blank", rel: "noopener noreferrer" })}
    >
      {ctx.t("screen.openLink")}
      {phoneOrMail ? null : <span className="sr-only"> ({ctx.t("screen.newWindow")})</span>}
    </a>
  );
}

/** Lettore di un contenuto incorporato (L3), con il servizio da cui arriva. */
function EmbedView({ tile, ctx }: { tile: PublicTile; ctx: Ctx }) {
  if (tile.action.kind !== "embed") return null;
  const name = EMBED_NAMES[tile.action.provider];
  return (
    <div className="flex flex-col gap-2">
      <EmbedFrame src={tile.action.src} shape={tile.action.shape} title={plain(tile.label, ctx) || name} />
      <p className="text-center text-xs text-[var(--dt-muted)]">{ctx.t("screen.embedFrom", { service: name })}</p>
      <a href={tile.action.url} target="_blank" rel="noopener noreferrer" className="dt-button" data-variant="soft">
        {ctx.t("screen.embedOpen", { service: name })}
        <span className="sr-only"> ({ctx.t("screen.newWindow")})</span>
      </a>
    </div>
  );
}

/**
 * Icona Modulo: domande nella lingua del visitatore. `siteKey` (Turnstile) lo
 * passa il server solo sulla pagina pubblica; senza, il modulo non si invia
 * (anteprima dell'editor).
 */
export function FormPanel({ tile, ctx, siteKey, preview }: { tile: PublicTile; ctx: Ctx; siteKey: string | null; preview: boolean }) {
  if (tile.action.kind !== "form") return null;
  const form = tile.action.form;
  const def = ctx.data.profile.defaultLanguage;
  const pick = (value: LocalizedText | undefined) => (value ? localized(value, ctx.locale, def) : null);
  return (
    <FormView
      slug={ctx.data.profile.slug}
      tileId={tile.id}
      lang={ctx.locale}
      intro={pick(form.intro)?.text ?? null}
      thanks={pick(form.thanks)?.text ?? null}
      hasEmail={form.fields.some((f) => f.type === "email")}
      fields={form.fields.map((f) => {
        const label = pick(f.label);
        return {
          id: f.id,
          type: f.type,
          label: label?.text ?? f.id,
          lang: label?.lang ?? ctx.locale,
          required: f.required === true,
          options: (f.options ?? []).map((o) => pick(o)?.text ?? ""),
        };
      })}
      siteKey={siteKey}
      preview={preview}
      privacyHref="/privacy"
      labels={{
        optional: ctx.t("screen.form.optional"),
        choose: ctx.t("screen.form.choose"),
        consent: ctx.t("screen.form.consent", { page: plain(ctx.data.profile.name, ctx) }),
        privacy: ctx.t("screen.form.privacy"),
        copy: ctx.t("screen.form.copy"),
        submit: ctx.t("screen.form.submit"),
        sending: ctx.t("screen.form.sending"),
        doneTitle: ctx.t("screen.form.doneTitle"),
        doneText: ctx.t("screen.form.doneText"),
        errRequired: ctx.t("screen.form.errRequired"),
        errInvalid: ctx.t("screen.form.errInvalid"),
        errConsent: ctx.t("screen.form.errConsent"),
        preview: ctx.t("screen.form.preview"),
        previewOpen: ctx.t("screen.form.previewOpen"),
        unavailable: ctx.t("screen.form.unavailable"),
      }}
    />
  );
}

function PanelContent({ tile, ctx, locked, body }: { tile: PublicTile; ctx: Ctx; locked: boolean; body?: ReactNode }) {
  // L4: icona con il codice; la configurazione arriva solo con il codice giusto.
  if (tile.action.kind === "coded") {
    return (
      <TileCodeGate
        slug={ctx.data.profile.slug}
        tile={{ id: tile.id, type: tile.type, label: tile.label as Record<string, string>, icon: tile.icon, color: tile.color, title: plain(tile.label, ctx) }}
        labels={{
          title: ctx.t("screen.tileCode.title"),
          hint: ctx.t("screen.tileCode.hint"),
          code: ctx.t("screen.tileCode.label"),
          submit: ctx.t("screen.tileCode.submit"),
          wrong: ctx.t("screen.tileCode.wrong"),
          wait: ctx.t("screen.pin.wait"),
          error: ctx.t("screen.pin.error"),
          open: ctx.t("screen.openLink"),
          newWindow: ctx.t("screen.newWindow"),
          embedFrom: ctx.t("screen.embedFrom", { service: "{service}" }),
          embedOpen: ctx.t("screen.embedOpen", { service: "{service}" }),
        }}
      />
    );
  }
  return (
    <>
      {locked ? <PinGateFor ctx={ctx} /> : null}
      {tile.action.kind === "panel" && plain(tile.action.body, ctx) ? (
        <Text value={tile.action.body} ctx={ctx} as="p" className="dt-card dt-break whitespace-pre-line p-4 leading-relaxed" />
      ) : null}
      {tile.action.kind === "panel" ? <BlocksView blocks={tile.action.blocks} ctx={ctx} tileId={tile.id} /> : null}
      <WifiCard tile={tile} ctx={ctx} />
      <PanelButtons tile={tile} ctx={ctx} />
      <EmbedView tile={tile} ctx={ctx} />
      <OpenButton tile={tile} ctx={ctx} />
      {tile.action.kind === "form" && !body ? <FormPanel tile={tile} ctx={ctx} siteKey={null} preview /> : null}
      {body}
    </>
  );
}

export function PanelScreen({ tile, body, ...ctx }: Ctx & { tile: PanelTile; body?: ReactNode }) {
  // C4: con il PIN password e codici arrivano vuoti; il PIN li sblocca nel telefono.
  const locked = ctx.data.screen.locked && tileHasCodes(tile);
  const wrap = (content: ReactNode) =>
    locked ? <CodesProvider slug={ctx.data.profile.slug}>{content}</CodesProvider> : content;
  return (
    <ThemedFrame profile={ctx.data.profile} locale={ctx.locale}>
      <OfflineBanner message={ctx.t("screen.offline")} />
      {isPublicScreenBase(ctx.basePath) ? <EventBeacon slug={ctx.data.profile.slug} /> : null}
      <main className={`flex flex-1 flex-col ${ctx.data.branding ? "pb-40" : "pb-28"}`}>
        <div className="sticky top-0 z-10 flex items-center gap-1 border-b border-[var(--dt-line)] bg-[var(--dt-bg)] px-1">
          <Link href={`${ctx.basePath}${ctx.query}`} className="dt-back" data-testid="panel-back">
            <ArrowLeft aria-hidden="true" className="size-5" />
            <span>{ctx.t("screen.back")}</span>
          </Link>
          <span className="dt-break min-w-0 flex-1 truncate pe-3 text-end text-sm text-[var(--dt-muted)]">
            {plain(ctx.data.profile.name, ctx)}
          </span>
        </div>
        {wrap(
          <article className="flex flex-col gap-4 p-4">
            <div className="flex items-center gap-3">
              <Glyph tile={tile} />
              <Text value={tile.label} ctx={ctx} as={ctx.heading ?? "h1"} className="dt-break text-2xl font-bold" />
            </div>
            {tile.warning ? (
              <ContentGate
                storageKey={`${ctx.data.profile.slug}:${tile.id}`}
                labels={warningLabels(ctx, tile.warning)}
                backHref={`${ctx.basePath}${ctx.query}`}
              >
                <PanelContent tile={tile} ctx={ctx} locked={locked} body={body} />
              </ContentGate>
            ) : (
              <PanelContent tile={tile} ctx={ctx} locked={locked} body={body} />
            )}
          </article>
        )}
      </main>
      <ActionBar ctx={ctx} />
      <ProfileWarning ctx={ctx} />
    </ThemedFrame>
  );
}
