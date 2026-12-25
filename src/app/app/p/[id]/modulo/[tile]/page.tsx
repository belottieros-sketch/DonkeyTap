import Link from "next/link";
import { Suspense } from "react";
import { ArrowDown, ArrowUp, Eye, Inbox, Pencil, Plus } from "lucide-react";

import { ActionForm } from "@/components/editor/action-form";
import { editorTranslator, textIn } from "@/lib/editor/context";
import { FORM_KINDS, MAX_FORM_FIELDS } from "@/lib/tiles/form";

import { changeFormKind, moveQuestion, saveFormTexts } from "../../../../form-editor-actions";
import { LoadingBlock } from "../../../../loading-block";
import { loadFormEditor } from "./context";

export default function Page({ params }: PageProps<"/app/p/[id]/modulo/[tile]">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <FormEditor params={params} />
    </Suspense>
  );
}

async function FormEditor({ params }: { params: PageProps<"/app/p/[id]/modulo/[tile]">["params"] }) {
  const { id, tile: tileId } = await params;
  const [{ profile, tile, config, base }, { t }] = await Promise.all([loadFormEditor(id, tileId), editorTranslator()]);
  const lang = profile.defaultLanguage;
  const full = config.fields.length >= MAX_FORM_FIELDS;

  return (
    <div className="ed-page">
      <Link href={`/app/p/${profile.id}/icone`} className="text-sm font-semibold text-muted">
        ← {textIn(profile.name, lang)}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="dt-break text-2xl font-bold">{textIn(tile.label, lang) || t("editor.tiles.kind.form")}</h1>
        <Link href={`/app/p/${profile.id}/anteprima/i/${tile.id}`} className="ed-button" data-variant="soft" data-testid="form-preview">
          <Eye aria-hidden="true" className="size-4" />
          {t("editor.blocks.preview")}
        </Link>
      </div>
      <p className="ed-hint">{t("editor.form.intro", { kind: t(`editor.form.kind.${config.kind}`) })}</p>

      <Link href={`/app/p/${profile.id}/richieste`} className="ed-link ed-card font-medium" data-testid="form-requests">
        <span className="flex items-center gap-3">
          <Inbox aria-hidden="true" className="size-5" />
          {t("editor.form.requestsLink")}
        </span>
      </Link>

      <section className="ed-card" aria-labelledby="questions-title">
        <h2 id="questions-title" className="font-semibold">{t("editor.form.questions")}</h2>
        <ul className="divide-y divide-line">
          {config.fields.map((f, index) => (
            <li key={f.id} className="flex items-center gap-1 py-1" data-testid="form-question" data-type={f.type}>
              <Link href={`${base}/domanda/${f.id}`} className="flex min-h-11 min-w-0 flex-1 flex-col justify-center">
                <span className="text-xs font-semibold text-muted">
                  {t(`editor.form.type.${f.type}`)}
                  {f.required ? ` · ${t("editor.form.requiredShort")}` : ""}
                </span>
                <span className="dt-break line-clamp-2">{textIn(f.label as Record<string, string>, lang)}</span>
              </Link>
              <form action={moveQuestion.bind(null, profile.id, tile.id, f.id, "up")}>
                <button type="submit" className="grid size-11 place-items-center rounded-lg disabled:opacity-30" disabled={index === 0} aria-label={t("editor.tiles.moveUp")}>
                  <ArrowUp aria-hidden="true" className="size-4" />
                </button>
              </form>
              <form action={moveQuestion.bind(null, profile.id, tile.id, f.id, "down")}>
                <button type="submit" className="grid size-11 place-items-center rounded-lg disabled:opacity-30" disabled={index === config.fields.length - 1} aria-label={t("editor.tiles.moveDown")}>
                  <ArrowDown aria-hidden="true" className="size-4" />
                </button>
              </form>
              <Link href={`${base}/domanda/${f.id}`} className="grid size-11 place-items-center rounded-lg" aria-label={t("editor.form.editQuestion")}>
                <Pencil aria-hidden="true" className="size-4" />
              </Link>
            </li>
          ))}
        </ul>
        {full ? (
          <p className="ed-hint">{t("editor.form.errFull")}</p>
        ) : (
          <Link href={`${base}/domanda/nuova`} className="ed-button" data-variant="soft" data-testid="form-add-question">
            <Plus aria-hidden="true" className="size-4" />
            {t("editor.form.addQuestion")}
          </Link>
        )}
      </section>

      <section className="ed-card" aria-labelledby="texts-title">
        <h2 id="texts-title" className="font-semibold">{t("editor.form.textsTitle")}</h2>
        <ActionForm action={saveFormTexts.bind(null, profile.id, tile.id)} submitLabel={t("editor.save")} pendingLabel={t("editor.saving")} testId="form-texts">
          <label className="ed-field">
            {t("editor.form.introLabel")}
            <textarea className="ed-input" name="intro" rows={3} maxLength={500} lang={lang} defaultValue={textIn(config.intro as Record<string, string> | undefined, lang)} data-testid="form-intro" />
            <span className="ed-hint">{t("editor.form.introHint")}</span>
          </label>
          <label className="ed-field">
            {t("editor.form.thanksLabel")}
            <textarea className="ed-input" name="thanks" rows={2} maxLength={300} lang={lang} defaultValue={textIn(config.thanks as Record<string, string> | undefined, lang)} data-testid="form-thanks" />
            <span className="ed-hint">{t("editor.form.thanksHint")}</span>
          </label>
        </ActionForm>
      </section>

      <details className="ed-card">
        <summary className="min-h-11 cursor-pointer content-center font-semibold">{t("editor.form.changeKind")}</summary>
        <ActionForm action={changeFormKind.bind(null, profile.id, tile.id)} submitLabel={t("editor.form.changeKindButton")} pendingLabel={t("editor.saving")} variant="soft" testId="form-kind">
          <label className="ed-field">
            {t("editor.form.kindTitle")}
            <select className="ed-input" name="kind" defaultValue={config.kind} data-testid="form-kind-select">
              {FORM_KINDS.map((k) => (
                <option key={k} value={k}>
                  {t(`editor.form.kind.${k}`)}
                </option>
              ))}
            </select>
          </label>
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input type="checkbox" name="confirm" className="size-5" data-testid="form-kind-confirm" />
            {t("editor.form.kindReplace")}
          </label>
        </ActionForm>
      </details>
    </div>
  );
}
