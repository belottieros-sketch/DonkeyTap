import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { editorTranslator, textIn } from "@/lib/editor/context";

import { deleteSection, saveSection } from "../../../../../../menu-actions";
import { LoadingBlock } from "../../../../../../loading-block";
import { loadMenuEditor } from "../../context";

export default function Page({ params }: PageProps<"/app/p/[id]/menu/[tile]/sezione/[section]">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <EditSection params={params} />
    </Suspense>
  );
}

async function EditSection({ params }: { params: PageProps<"/app/p/[id]/menu/[tile]/sezione/[section]">["params"] }) {
  const { id, tile: tileId, section: sectionId } = await params;
  const [{ profile, tile, sections, items, categories }, { t, locale }] = await Promise.all([loadMenuEditor(id, tileId), editorTranslator()]);
  const section = sections.find((s) => s.id === sectionId);
  if (!section) notFound();
  const lang = profile.defaultLanguage;
  const count = items.filter((i) => i.section_id === section.id).length;
  const back = `/app/p/${profile.id}/menu/${tile.id}`;

  return (
    <div className="ed-page">
      <Link href={back} className="text-sm font-semibold text-muted">
        ← {textIn(tile.label, lang)}
      </Link>
      <h1 className="dt-break text-2xl font-bold">{textIn(section.name, lang)}</h1>
      <section className="ed-card">
        <ActionForm action={saveSection.bind(null, profile.id, tile.id, section.id)} submitLabel={t("editor.save")} pendingLabel={t("editor.saving")}>
          <label className="ed-field">
            {t("editor.menu.sectionName")}
            <input className="ed-input" name="name" required maxLength={80} lang={lang} defaultValue={textIn(section.name, lang)} data-testid="section-name" />
          </label>
          <label className="ed-field">
            {t("editor.menu.category")}
            <span className="ed-hint">{t("editor.menu.categoryHint")}</span>
            <select className="ed-input" name="category" defaultValue={section.category ?? ""} data-testid="section-category">
              <option value="">{t("editor.menu.categoryAuto")}</option>
              {categories.map((c) => (
                <option key={c.key} value={c.key}>
                  {textIn(c.names, locale)}
                </option>
              ))}
            </select>
          </label>
        </ActionForm>
      </section>
      <form action={deleteSection.bind(null, profile.id, tile.id, section.id)} className="flex flex-col gap-2">
        <p className="ed-hint">{t("editor.menu.deleteSectionHint", { count })}</p>
        <button type="submit" className="ed-button w-full" data-variant="danger" data-testid="section-delete">
          {t("editor.menu.deleteSection")}
        </button>
      </form>
    </div>
  );
}
