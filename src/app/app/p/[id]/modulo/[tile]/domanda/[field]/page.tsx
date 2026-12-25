import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { editorTranslator, textIn } from "@/lib/editor/context";
import { FIELD_TYPES } from "@/lib/tiles/form";

import { deleteQuestion, saveQuestion } from "../../../../../../form-editor-actions";
import { LoadingBlock } from "../../../../../../loading-block";
import { loadFormEditor } from "../../context";

export default function Page({ params }: PageProps<"/app/p/[id]/modulo/[tile]/domanda/[field]">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Question params={params} />
    </Suspense>
  );
}

async function Question({ params }: { params: PageProps<"/app/p/[id]/modulo/[tile]/domanda/[field]">["params"] }) {
  const { id, tile: tileId, field: fieldId } = await params;
  const [{ profile, tile, config, base }, { t }] = await Promise.all([loadFormEditor(id, tileId), editorTranslator()]);
  const lang = profile.defaultLanguage;
  const isNew = fieldId === "nuova";
  const field = isNew ? null : config.fields.find((f) => f.id === fieldId);
  if (!isNew && !field) notFound();
  const options = (field?.options ?? []).map((o) => textIn(o as Record<string, string>, lang)).join("\n");

  return (
    <div className="ed-page">
      <Link href={base} className="text-sm font-semibold text-muted">
        ← {textIn(tile.label, lang) || t("editor.tiles.kind.form")}
      </Link>
      <h1 className="text-2xl font-bold">{isNew ? t("editor.form.addQuestion") : t("editor.form.editQuestion")}</h1>
      <section className="ed-card">
        <ActionForm action={saveQuestion.bind(null, profile.id, tile.id, field?.id ?? null)} submitLabel={t("editor.save")} pendingLabel={t("editor.saving")} testId="question-form">
          <label className="ed-field">
            {t("editor.form.questionLabel")}
            <input className="ed-input" name="label" required maxLength={80} lang={lang} defaultValue={field ? textIn(field.label as Record<string, string>, lang) : ""} data-testid="question-label" />
          </label>
          <label className="ed-field">
            {t("editor.form.questionType")}
            <select className="ed-input" name="type" defaultValue={field?.type ?? "text"} data-testid="question-type">
              {FIELD_TYPES.map((type) => (
                <option key={type} value={type}>
                  {t(`editor.form.type.${type}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="ed-field">
            {t("editor.form.options")}
            <textarea className="ed-input" name="options" rows={4} lang={lang} defaultValue={options} data-testid="question-options" />
            <span className="ed-hint">{t("editor.form.optionsHint")}</span>
          </label>
          <label className="flex min-h-11 items-center gap-3">
            <input type="checkbox" name="required" defaultChecked={field?.required === true} className="size-5" data-testid="question-required" />
            {t("editor.form.required")}
          </label>
        </ActionForm>
      </section>
      {field && config.fields.length > 1 ? (
        <form action={deleteQuestion.bind(null, profile.id, tile.id, field.id)}>
          <button type="submit" className="ed-button" data-variant="danger" data-testid="question-delete">
            {t("editor.form.deleteQuestion")}
          </button>
        </form>
      ) : null}
    </div>
  );
}
