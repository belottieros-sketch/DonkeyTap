import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { editorTranslator, requireProfile, textIn } from "@/lib/editor/context";
import { tileEditorContext } from "@/lib/editor/tile-context";
import { kindOf } from "@/lib/editor/tiles";

import { deleteTile } from "../../../../actions";
import { LoadingBlock } from "../../../../loading-block";
import { TileForm } from "../tile-form";

export default function Page({ params }: PageProps<"/app/p/[id]/icone/[tile]">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <EditTile params={params} />
    </Suspense>
  );
}

async function EditTile({ params }: { params: PageProps<"/app/p/[id]/icone/[tile]">["params"] }) {
  const { id, tile: tileId } = await params;
  const [{ supabase, profile }, { t }] = await Promise.all([requireProfile(id, `/app/p/${id}/icone`), editorTranslator()]);
  if (!/^[0-9a-f-]{36}$/.test(tileId)) notFound();
  const { data: tile } = await supabase
    .from("tiles")
    .select("id, type, icon, label, config, service, in_action_bar, parent_id, highlight, content_warning, show_from, show_until")
    .eq("id", tileId)
    .eq("screen_id", profile.screenId)
    .maybeSingle();
  if (!tile) notFound();
  const kind = kindOf(tile);
  if (!kind) notFound();
  const [{ data: services }, ctx] = await Promise.all([
    kind === "service"
      ? supabase.from("link_services").select("key, name, service_group").eq("active", true).order("name")
      : Promise.resolve({ data: [] }),
    tileEditorContext(supabase, profile),
  ]);

  return (
    <div className="ed-page">
      <Link href={`/app/p/${profile.id}/icone`} className="text-sm font-semibold text-muted">
        ← {textIn(profile.name, profile.defaultLanguage)}
      </Link>
      <h1 className="text-2xl font-bold">{t(`editor.tiles.kind.${kind}`)}</h1>
      {kind === "menu" ? (
        <Link href={`/app/p/${profile.id}/menu/${tile.id}`} className="ed-button" data-testid="open-menu">
          {t("editor.menu.openMenu")}
        </Link>
      ) : null}
      {kind === "panel" ? (
        <Link href={`/app/p/${profile.id}/scheda/${tile.id}`} className="ed-button" data-testid="open-blocks">
          {t("editor.blocks.openBlocks")}
        </Link>
      ) : null}
      {kind === "form" ? (
        <Link href={`/app/p/${profile.id}/modulo/${tile.id}`} className="ed-button" data-testid="open-form">
          {t("editor.form.openForm")}
        </Link>
      ) : null}
      {kind === "folder" ? (
        <Link href={`/app/p/${profile.id}/icone/nuova?cartella=${tile.id}`} className="ed-button" data-variant="soft" data-testid="folder-add">
          {t("editor.tiles.add")}
        </Link>
      ) : null}
      <section className="ed-card">
        <TileForm
          profile={profile}
          tileId={tile.id}
          kind={kind}
          services={services ?? []}
          t={t}
          options={{
            ...ctx,
            hasPin: ctx.pinned.has(tile.id),
            parentId: tile.parent_id,
            highlight: tile.highlight,
            warning: tile.content_warning,
            showFrom: tile.show_from,
            showUntil: tile.show_until,
          }}
          values={{
            label: textIn(tile.label, profile.defaultLanguage),
            icon: tile.icon,
            service: tile.service,
            config: tile.config ?? {},
            inActionBar: tile.in_action_bar,
          }}
        />
      </section>
      <form action={deleteTile.bind(null, profile.id, tile.id)}>
        <button type="submit" className="ed-button w-full" data-variant="danger" data-testid="tile-delete">
          {t("editor.tiles.deleteTile")}
        </button>
      </form>
    </div>
  );
}
