import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { editorTranslator, textIn } from "@/lib/editor/context";

import { deleteBlock } from "../../../../../block-actions";
import { LoadingBlock } from "../../../../../loading-block";
import { BlockForm } from "../block-form";
import { loadPanelEditor } from "../context";

export default function Page({ params }: PageProps<"/app/p/[id]/scheda/[tile]/[block]">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <EditBlock params={params} />
    </Suspense>
  );
}

async function EditBlock({ params }: { params: PageProps<"/app/p/[id]/scheda/[tile]/[block]">["params"] }) {
  const { id, tile: tileId, block: raw } = await params;
  if (!/^\d{1,2}$/.test(raw)) notFound();
  const index = Number(raw);
  const [{ profile, tile, blocks, base }, { t, locale }] = await Promise.all([loadPanelEditor(id, tileId), editorTranslator()]);
  const block = blocks[index];
  if (!block) notFound();
  return (
    <div className="ed-page">
      <Link href={base} className="text-sm font-semibold text-muted">
        ← {textIn(tile.label, profile.defaultLanguage)}
      </Link>
      <h1 className="text-2xl font-bold">{t("editor.blocks.editTitle", { type: t(`editor.blocks.type.${block.type}`) })}</h1>
      <section className="ed-card">
        <BlockForm profile={profile} tileId={tile.id} index={index} type={block.type} block={block} t={t} locale={locale} />
      </section>
      <form action={deleteBlock.bind(null, profile.id, tile.id, index)}>
        <button type="submit" className="ed-button w-full" data-variant="danger" data-testid="block-delete">
          {t("editor.blocks.delete")}
        </button>
      </form>
    </div>
  );
}
