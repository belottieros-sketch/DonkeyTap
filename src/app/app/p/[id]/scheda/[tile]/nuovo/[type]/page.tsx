import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { editorTranslator, textIn } from "@/lib/editor/context";
import { BLOCK_TYPES, type BlockType } from "@/lib/tiles/blocks";

import { LoadingBlock } from "../../../../../../loading-block";
import { BlockForm } from "../../block-form";
import { loadPanelEditor } from "../../context";

export default function Page({ params }: PageProps<"/app/p/[id]/scheda/[tile]/nuovo/[type]">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <NewBlock params={params} />
    </Suspense>
  );
}

async function NewBlock({ params }: { params: PageProps<"/app/p/[id]/scheda/[tile]/nuovo/[type]">["params"] }) {
  const { id, tile: tileId, type } = await params;
  if (!(BLOCK_TYPES as readonly string[]).includes(type)) notFound();
  const [{ profile, tile, base }, { t, locale }] = await Promise.all([loadPanelEditor(id, tileId), editorTranslator()]);
  return (
    <div className="ed-page">
      <Link href={base} className="text-sm font-semibold text-muted">
        ← {textIn(tile.label, profile.defaultLanguage)}
      </Link>
      <h1 className="text-2xl font-bold">{t("editor.blocks.newTitle", { type: t(`editor.blocks.type.${type as BlockType}`) })}</h1>
      <section className="ed-card">
        <BlockForm profile={profile} tileId={tile.id} index={null} type={type as BlockType} block={undefined} t={t} locale={locale} />
      </section>
    </div>
  );
}
