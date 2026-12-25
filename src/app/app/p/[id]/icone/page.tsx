import Link from "next/link";
import { Suspense } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus } from "lucide-react";

import { TileIcon } from "@/components/phone-screen/tile-icon";
import { editorTranslator, requireProfile, textIn } from "@/lib/editor/context";
import { treeOrder } from "@/lib/editor/tile-options";
import { kindOf } from "@/lib/editor/tiles";

import { moveTile, toggleTile } from "../../../actions";
import { LoadingBlock } from "../../../loading-block";

export default function Page({ params }: PageProps<"/app/p/[id]/icone">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Tiles params={params} />
    </Suspense>
  );
}

type TemplateTile = { type: string; icon: string; kind?: string; label: Record<string, string> };

async function Tiles({ params }: { params: PageProps<"/app/p/[id]/icone">["params"] }) {
  const { id } = await params;
  const [{ supabase, profile }, { t, locale }] = await Promise.all([requireProfile(id, `/app/p/${id}/icone`), editorTranslator()]);
  const lang = profile.defaultLanguage;
  const [{ data: tiles }, { data: template }, { data: services }] = await Promise.all([
    supabase
      .from("tiles")
      .select("id, type, icon, label, config, service, visible, in_action_bar, parent_id, highlight, content_warning, show_from, show_until")
      .eq("screen_id", profile.screenId)
      .order("position")
      .order("created_at"),
    profile.template
      ? supabase.from("templates").select("definition").eq("key", profile.template).maybeSingle()
      : Promise.resolve({ data: null }),
    supabase.from("link_services").select("key, icon, background"),
  ]);
  const { data: pins } = await supabase.rpc("profile_tile_pins", { p_profile: profile.id });
  const pinned = new Set(((pins ?? []) as unknown as string[]).map(String));
  // T7 (L1): le icone di una cartella subito sotto la cartella, rientrate.
  const list = treeOrder(tiles ?? []);
  const logo = new Map((services ?? []).map((s) => [s.key, s]));

  // Suggerimenti del modello non ancora usati (stesso disegno).
  const used = new Set(list.map((tile) => tile.icon));
  const suggestions = (((template?.definition as { screens?: { tiles?: TemplateTile[] }[] } | null)?.screens?.[0]?.tiles ?? []) as TemplateTile[])
    .map((s) => ({ ...s, editorKind: s.type === "contact" ? s.kind : s.type === "panel" ? "panel" : s.type === "link" ? "link" : null }))
    .filter((s) => s.editorKind && !used.has(s.icon));

  return (
    <div className="ed-page">
      <Link href={`/app/p/${profile.id}`} className="text-sm font-semibold text-muted">
        ← {textIn(profile.name, lang)}
      </Link>
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{t("editor.hub.tiles")}</h1>
        <Link href={`/app/p/${profile.id}/icone/nuova`} className="ed-button" data-testid="add-tile">
          <Plus aria-hidden="true" className="size-4" />
          {t("editor.tiles.add")}
        </Link>
      </div>

      <Link href={`/app/p/${profile.id}/importa`} className="ed-button" data-variant="soft" data-testid="open-import">
        {t("editor.import.open")}
      </Link>

      <section className="ed-card">
        {list.length === 0 ? (
          <p className="text-muted">{t("editor.tiles.empty")}</p>
        ) : (
          <ol className="divide-y divide-line" data-testid="tile-list">
            {list.map((tile) => {
              const service = tile.service ? logo.get(tile.service) : null;
              const editable = kindOf(tile) !== null;
              const siblings = list.filter((other) => other.parent_id === tile.parent_id);
              const index = siblings.findIndex((other) => other.id === tile.id);
              const tags = [
                tile.highlight === "large" ? t("editor.tiles.large") : tile.highlight === "pulse" ? t("editor.tiles.pulse") : null,
                pinned.has(tile.id) ? t("editor.tiles.coded") : null,
                tile.content_warning ? t("editor.tiles.warned") : null,
                tile.show_from || tile.show_until ? t("editor.tiles.scheduled") : null,
              ].filter(Boolean);
              return (
                <li
                  key={tile.id}
                  className={`flex items-center gap-2 py-2 ${tile.depth ? "ps-6" : ""}`}
                  data-testid="tile-row"
                  data-visible={tile.visible}
                  data-depth={tile.depth}
                >
                  <span
                    className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-xl border border-line"
                    style={service?.icon ? { background: service.background } : undefined}
                    aria-hidden="true"
                  >
                    {service?.icon ? (
                      // eslint-disable-next-line @next/next/no-img-element -- logo del servizio
                      <img src={service.icon} alt="" className="size-6 object-contain" />
                    ) : (
                      <TileIcon name={tile.icon} className="size-5" />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`block truncate font-medium ${tile.visible ? "" : "text-muted line-through"}`}>
                      {textIn(tile.label, lang)}
                    </span>
                    <span className="flex gap-2 text-xs text-muted">
                      {!tile.visible ? <span>{t("editor.tiles.hidden")}</span> : null}
                      {tile.in_action_bar ? <span>{t("editor.tiles.inBar")}</span> : null}
                      {tags.length ? <span data-testid="tile-tags">{tags.join(" · ")}</span> : null}
                    </span>
                  </span>
                  <form action={moveTile.bind(null, profile.id, tile.id, "up")}>
                    <button type="submit" className="grid size-11 place-items-center rounded-lg disabled:opacity-30" disabled={index === 0} aria-label={t("editor.tiles.moveUp")}>
                      <ArrowUp aria-hidden="true" className="size-4" />
                    </button>
                  </form>
                  <form action={moveTile.bind(null, profile.id, tile.id, "down")}>
                    <button type="submit" className="grid size-11 place-items-center rounded-lg disabled:opacity-30" disabled={index === siblings.length - 1} aria-label={t("editor.tiles.moveDown")}>
                      <ArrowDown aria-hidden="true" className="size-4" />
                    </button>
                  </form>
                  <form action={toggleTile.bind(null, profile.id, tile.id)}>
                    {/* Interruttore (T6.1): acceso = icona visibile sulla schermata. */}
                    <button
                      type="submit"
                      role="switch"
                      aria-checked={tile.visible}
                      className="ed-switch"
                      aria-label={tile.visible ? t("editor.tiles.hide") : t("editor.tiles.show")}
                      data-testid="tile-toggle"
                    >
                      <span aria-hidden="true" />
                    </button>
                  </form>
                  {editable ? (
                    <Link href={`/app/p/${profile.id}/${tile.type === "menu" ? "menu" : tile.type === "panel" ? "scheda" : tile.type === "form" ? "modulo" : "icone"}/${tile.id}`} className="grid size-11 place-items-center rounded-lg" aria-label={t("editor.tiles.edit")} data-testid="tile-edit">
                      <Pencil aria-hidden="true" className="size-4" />
                    </Link>
                  ) : (
                    <span className="size-11" />
                  )}
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {suggestions.length > 0 ? (
        <section className="ed-card">
          <h2 className="font-semibold">{t("editor.tiles.suggestions")}</h2>
          <ul className="flex flex-wrap gap-2">
            {suggestions.map((s) => {
              const query = new URLSearchParams({ label: textIn(s.label, lang) || textIn(s.label, locale), icon: s.icon });
              return (
                <li key={`${s.icon}-${s.editorKind}`}>
                  <Link
                    href={`/app/p/${profile.id}/icone/nuova/${s.editorKind}?${query}`}
                    className="ed-button"
                    data-variant="soft"
                    data-testid="tile-suggestion"
                  >
                    <TileIcon name={s.icon} className="size-4" />
                    {textIn(s.label, lang) || textIn(s.label, locale)}
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
