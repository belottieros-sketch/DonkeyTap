import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { editorTranslator, requireProfile, textIn } from "@/lib/editor/context";
import { tileEditorContext } from "@/lib/editor/tile-context";
import { DEFAULT_ICON, isTileKind } from "@/lib/editor/tiles";

import { LoadingBlock } from "../../../../../loading-block";
import { TileForm } from "../../tile-form";

export default function Page({ params, searchParams }: PageProps<"/app/p/[id]/icone/nuova/[kind]">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <NewTile params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function NewTile({
  params,
  searchParams,
}: Pick<PageProps<"/app/p/[id]/icone/nuova/[kind]">, "params" | "searchParams">) {
  const [{ id, kind }, query] = await Promise.all([params, searchParams]);
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
  if (!isTileKind(kind)) notFound();
  const [{ supabase, profile }, { t }] = await Promise.all([requireProfile(id, `/app/p/${id}/icone`), editorTranslator()]);
  const [{ data: services }, ctx] = await Promise.all([
    kind === "service"
      ? supabase.from("link_services").select("key, name, service_group").eq("active", true).order("name")
      : Promise.resolve({ data: [] }),
    tileEditorContext(supabase, profile),
  ]);
  // Da una cartella (L1): "Aggiungi un'icona qui" la propone già dentro.
  const parent = ctx.folders.some((f) => f.id === one(query.cartella)) ? one(query.cartella) : null;

  return (
    <div className="ed-page">
      <Link href={`/app/p/${profile.id}/icone/nuova`} className="text-sm font-semibold text-muted">
        ← {textIn(profile.name, profile.defaultLanguage)}
      </Link>
      <h1 className="text-2xl font-bold">{t(`editor.tiles.kind.${kind}`)}</h1>
      <section className="ed-card">
        <TileForm
          profile={profile}
          tileId={null}
          kind={kind}
          services={services ?? []}
          t={t}
          options={{ ...ctx, hasPin: false, parentId: parent, highlight: null, warning: null, showFrom: null, showUntil: null }}
          values={{
            label: one(query.label).slice(0, 40) || (kind === "service" ? "" : t(`editor.tiles.kind.${kind}`)),
            icon: /^[a-z0-9-]{1,40}$/.test(one(query.icon)) ? one(query.icon) : DEFAULT_ICON[kind],
            config: {},
            inActionBar: false,
          }}
        />
      </section>
    </div>
  );
}
