import Link from "next/link";
import { Suspense } from "react";
import { AlignLeft, ArrowDown, ArrowUp, CalendarDays, Clock, Contact, Eye, KeyRound, List, Megaphone, Pencil, Plus } from "lucide-react";

import { editorTranslator, textIn } from "@/lib/editor/context";
import { BLOCK_TYPES, type Block, type BlockType } from "@/lib/tiles/blocks";

import { moveBlock } from "../../../../block-actions";
import { LoadingBlock } from "../../../../loading-block";
import { loadPanelEditor } from "./context";

const BLOCK_ICONS: Record<BlockType, typeof Contact> = {
  contacts: Contact,
  hours: Clock,
  weekly: CalendarDays,
  list: List,
  notice: Megaphone,
  text: AlignLeft,
  code: KeyRound,
};

export default function Page({ params }: PageProps<"/app/p/[id]/scheda/[tile]">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <PanelBlocks params={params} />
    </Suspense>
  );
}

/** Riga dell'elenco: titolo del blocco o la sua prima voce. */
function summary(block: Block, lang: string): string {
  if (block.title) return textIn(block.title, lang);
  switch (block.type) {
    case "contacts":
      return block.items.map((i) => textIn(i.label, lang)).join(" · ");
    case "hours":
      return block.periods.map((p) => (p.label ? textIn(p.label, lang) : "")).filter(Boolean).join(" · ");
    case "weekly":
      return block.items.map((i) => textIn(i.label, lang)).join(" · ");
    case "list":
      return block.items.map((i) => textIn(i, lang)).join(" · ");
    case "code":
      return block.items.map((i) => textIn(i.label, lang)).join(" · ");
    case "notice":
    case "text":
      return textIn(block.body, lang);
  }
}

async function PanelBlocks({ params }: { params: PageProps<"/app/p/[id]/scheda/[tile]">["params"] }) {
  const { id, tile: tileId } = await params;
  const [{ profile, tile, blocks, base }, { t }] = await Promise.all([loadPanelEditor(id, tileId), editorTranslator()]);
  const lang = profile.defaultLanguage;

  return (
    <div className="ed-page">
      <Link href={`/app/p/${profile.id}/icone`} className="text-sm font-semibold text-muted">
        ← {textIn(profile.name, lang)}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="dt-break text-2xl font-bold">{textIn(tile.label, lang) || t("editor.tiles.kind.panel")}</h1>
        <Link href={`/app/p/${profile.id}/anteprima/i/${tile.id}`} className="ed-button" data-variant="soft" data-testid="panel-preview">
          <Eye aria-hidden="true" className="size-4" />
          {t("editor.blocks.preview")}
        </Link>
      </div>
      <p className="ed-hint">{t("editor.blocks.intro")}</p>

      <section className="ed-card" aria-labelledby="blocks-title">
        <h2 id="blocks-title" className="font-semibold">{t("editor.blocks.title")}</h2>
        {blocks.length === 0 ? <p className="text-muted">{t("editor.blocks.empty")}</p> : null}
        <ul className="divide-y divide-line">
          {blocks.map((block, index) => {
            const Icon = BLOCK_ICONS[block.type];
            return (
              <li key={index} className="flex items-center gap-1 py-1" data-testid="editor-block" data-type={block.type}>
                <Link href={`${base}/${index}`} className="flex min-h-11 min-w-0 flex-1 items-center gap-2">
                  <Icon aria-hidden="true" className="size-5 shrink-0 text-muted" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-muted">{t(`editor.blocks.type.${block.type}`)}</span>
                    <span className="dt-break line-clamp-2 block">{summary(block, lang)}</span>
                  </span>
                </Link>
                <form action={moveBlock.bind(null, profile.id, tile.id, index, "up")}>
                  <button type="submit" className="grid size-11 place-items-center rounded-lg disabled:opacity-30" disabled={index === 0} aria-label={t("editor.tiles.moveUp")}>
                    <ArrowUp aria-hidden="true" className="size-4" />
                  </button>
                </form>
                <form action={moveBlock.bind(null, profile.id, tile.id, index, "down")}>
                  <button type="submit" className="grid size-11 place-items-center rounded-lg disabled:opacity-30" disabled={index === blocks.length - 1} aria-label={t("editor.tiles.moveDown")}>
                    <ArrowDown aria-hidden="true" className="size-4" />
                  </button>
                </form>
                <Link href={`${base}/${index}`} className="grid size-11 place-items-center rounded-lg" aria-label={t("editor.blocks.edit")}>
                  <Pencil aria-hidden="true" className="size-4" />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <section aria-labelledby="blocks-add" className="flex flex-col gap-2">
        <h2 id="blocks-add" className="font-semibold">{t("editor.blocks.add")}</h2>
        <ul className="ed-card divide-y divide-line">
          {BLOCK_TYPES.map((type) => {
            const Icon = BLOCK_ICONS[type];
            return (
              <li key={type}>
                <Link href={`${base}/nuovo/${type}`} className="ed-link" data-testid={`add-block-${type}`}>
                  <span className="flex min-w-0 items-center gap-3">
                    <Icon aria-hidden="true" className="size-5 shrink-0" />
                    <span className="min-w-0">
                      <span className="block font-medium">{t(`editor.blocks.type.${type}`)}</span>
                      <span className="block text-sm text-muted">{t(`editor.blocks.typeHint.${type}`)}</span>
                    </span>
                  </span>
                  <Plus aria-hidden="true" className="size-4 shrink-0 text-muted" />
                </Link>
              </li>
            );
          })}
        </ul>
      </section>

      <Link href={`/app/p/${profile.id}/icone/${tile.id}`} className="ed-button" data-variant="soft" data-testid="panel-settings">
        {t("editor.blocks.textAndButtons")}
      </Link>
    </div>
  );
}
