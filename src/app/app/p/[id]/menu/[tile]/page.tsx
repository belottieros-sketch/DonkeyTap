import Link from "next/link";
import { Suspense } from "react";
import { ArrowDown, ArrowUp, Download, Eye, Pencil, Plus } from "lucide-react";

import { ActionForm } from "@/components/editor/action-form";
import { editorTranslator, textIn } from "@/lib/editor/context";
import { publicEnv } from "@/lib/env";
import { LOCALE_NAMES, type Locale } from "@/lib/i18n/config";
import { formatPrice, menuFileUrl } from "@/lib/menu/menu-data";

import { moveSection, saveMenuNote, saveSection, setItemAvailable } from "../../../../menu-actions";
import { LoadingBlock } from "../../../../loading-block";
import { loadMenuEditor } from "./context";
import { MenuFileUploader } from "./menu-file-uploader";
import { MenuImport } from "./menu-import";
import { MenuOnline, MenuPresetPicker, MenuStylePicker } from "./menu-setup";

export default function Page({ params }: PageProps<"/app/p/[id]/menu/[tile]">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <MenuEditor params={params} />
    </Suspense>
  );
}

async function MenuEditor({ params }: { params: PageProps<"/app/p/[id]/menu/[tile]">["params"] }) {
  const { id, tile: tileId } = await params;
  const [data, { t, locale }] = await Promise.all([loadMenuEditor(id, tileId), editorTranslator()]);
  const { profile, tile, menu, sections, items, allergens, currency, onlineUrl, presets } = data;
  const lang = profile.defaultLanguage as Locale;
  const env = publicEnv();
  const base = `/app/p/${profile.id}/menu/${tile.id}`;
  const uploaderLabels = (kind: "photo" | "pdf") => ({
    choose: t(`editor.menu.${kind}Choose`),
    uploading: t("editor.menu.uploading"),
    remove: t(`editor.menu.${kind}Remove`),
    hint: t(`editor.menu.${kind}Hint`),
    tooBig: t(`editor.menu.${kind}TooBig`),
    type: t(`editor.menu.${kind}Type`),
    error: t(`editor.menu.${kind}Error`),
    open: t("editor.menu.pdfOpen"),
  });

  return (
    <div className="ed-page">
      <Link href={`/app/p/${profile.id}/icone`} className="text-sm font-semibold text-muted">
        ← {textIn(profile.name, lang)}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="dt-break text-2xl font-bold">{textIn(tile.label, lang) || t("editor.tiles.kind.menu")}</h1>
        <Link href={`/app/p/${profile.id}/anteprima/i/${tile.id}`} className="ed-button" data-variant="soft" data-testid="menu-preview">
          <Eye aria-hidden="true" className="size-4" />
          {t("editor.menu.preview")}
        </Link>
      </div>
      <p className="ed-hint">{t("editor.menu.languageNote", { language: LOCALE_NAMES[lang] })}</p>

      {onlineUrl ? (
        <p className="ed-card text-sm font-semibold" role="status" data-testid="menu-online-notice">
          {t("editor.menu.linkNotice")}
        </p>
      ) : null}

      <MenuStylePicker profileId={profile.id} tileId={tile.id} style={menu.style} t={t} />
      <MenuPresetPicker profileId={profile.id} tileId={tile.id} presets={presets} hasItems={items.length > 0} locale={locale} t={t} />

      <section className="ed-card" aria-labelledby="menu-sheet">
        <h2 id="menu-sheet" className="font-semibold">{t("editor.menu.sheetTitle")}</h2>
        <ol className="list-decimal pl-5 text-sm">
          <li>{t("editor.menu.sheetStep1")}</li>
          <li>{t("editor.menu.sheetStep2")}</li>
          <li>{t("editor.menu.sheetStep3")}</li>
        </ol>
        <div className="flex flex-wrap gap-2">
          <a href={`/modelli/menu-${lang}.xlsx`} download className="ed-button" data-variant="soft" data-testid="template-xlsx">
            <Download aria-hidden="true" className="size-4" />
            {t("editor.menu.templateXlsx")}
          </a>
          <a href={`/modelli/menu-${lang}.csv`} download className="ed-button" data-variant="soft" data-testid="template-csv">
            <Download aria-hidden="true" className="size-4" />
            {t("editor.menu.templateCsv")}
          </a>
        </div>
        <MenuImport
          profileId={profile.id}
          tileId={tile.id}
          base={lang}
          catalog={allergens}
          fallbackSection={{ [lang]: textIn(tile.label, lang) || t("editor.tiles.kind.menu") }}
          hasItems={items.length > 0}
          labels={{
            choose: t("editor.menu.importChoose"),
            reading: t("editor.menu.importReading"),
            hint: t("editor.menu.importHint"),
            replaceWarning: t("editor.menu.importReplace"),
            summary: t.raw("editor.menu.importSummary") as string,
            languages: t("editor.menu.importLanguages"),
            confirm: t("editor.menu.importConfirm"),
            confirming: t("editor.menu.importConfirming"),
            cancel: t("editor.menu.importCancel"),
            issuesTitle: t("editor.menu.importIssues"),
            more: t.raw("editor.menu.importMore") as string,
            errors: {
              noHeader: t("editor.menu.errNoHeader"),
              empty: t("editor.menu.errEmpty"),
              tooMany: t("editor.menu.errTooMany"),
              read: t("editor.menu.errRead"),
              issues: t("editor.menu.importIssues"),
            },
            issues: {
              price: t.raw("editor.menu.issue.price") as string,
              allergen: t.raw("editor.menu.issue.allergen") as string,
              available: t.raw("editor.menu.issue.available") as string,
              name: t.raw("editor.menu.issue.name") as string,
              tooLong: t.raw("editor.menu.issue.tooLong") as string,
              noDish: t.raw("editor.menu.issue.noDish") as string,
            },
          }}
        />
      </section>

      <section className="ed-card" aria-labelledby="menu-dishes">
        <h2 id="menu-dishes" className="font-semibold">{t("editor.menu.dishesTitle")}</h2>
        {sections.length === 0 ? <p className="text-muted">{t("editor.menu.noSections")}</p> : null}
        {sections.map((section, index) => {
          const list = items.filter((i) => i.section_id === section.id);
          return (
            <div key={section.id} id={`s-${section.id}`} className="flex scroll-mt-20 flex-col gap-1 border-t border-line pt-3" data-testid="editor-section">
              <div className="flex items-center gap-1">
                <h3 className="dt-break min-w-0 flex-1 font-semibold">{textIn(section.name, lang)}</h3>
                <form action={moveSection.bind(null, profile.id, tile.id, section.id, "up")}>
                  <button type="submit" className="grid size-11 place-items-center rounded-lg disabled:opacity-30" disabled={index === 0} aria-label={t("editor.tiles.moveUp")}>
                    <ArrowUp aria-hidden="true" className="size-4" />
                  </button>
                </form>
                <form action={moveSection.bind(null, profile.id, tile.id, section.id, "down")}>
                  <button type="submit" className="grid size-11 place-items-center rounded-lg disabled:opacity-30" disabled={index === sections.length - 1} aria-label={t("editor.tiles.moveDown")}>
                    <ArrowDown aria-hidden="true" className="size-4" />
                  </button>
                </form>
                <Link href={`${base}/sezione/${section.id}`} className="grid size-11 place-items-center rounded-lg" aria-label={t("editor.menu.editSection")}>
                  <Pencil aria-hidden="true" className="size-4" />
                </Link>
              </div>
              <ul className="divide-y divide-line">
                {list.map((item) => (
                  <li key={item.id} className="flex items-center gap-2 py-1" data-testid="editor-item">
                    <Link href={`${base}/piatto/${item.id}`} className="flex min-h-11 min-w-0 flex-1 items-center gap-2">
                      <span className={`dt-break min-w-0 flex-1 ${item.available ? "" : "text-muted line-through"}`}>{textIn(item.name, lang)}</span>
                      {item.price_cents !== null ? (
                        <span className="shrink-0 text-sm tabular-nums">{formatPrice(item.price_cents, currency, locale)}</span>
                      ) : null}
                    </Link>
                    <form action={setItemAvailable.bind(null, profile.id, tile.id, item.id, !item.available)}>
                      <button
                        type="submit"
                        className="min-h-11 rounded-lg px-2 text-xs font-semibold"
                        data-available={item.available}
                        aria-pressed={!item.available}
                        data-testid="item-soldout"
                      >
                        {t("editor.menu.soldOut")}
                        <span aria-hidden="true">{item.available ? " ○" : " ●"}</span>
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
              <Link href={`${base}/piatto/nuovo?sezione=${section.id}`} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold" data-testid="add-item">
                <Plus aria-hidden="true" className="size-4" />
                {t("editor.menu.addItem")}
              </Link>
            </div>
          );
        })}
        <ActionForm
          action={saveSection.bind(null, profile.id, tile.id, null)}
          submitLabel={t("editor.menu.addSection")}
          pendingLabel={t("editor.saving")}
          variant="soft"
          testId="add-section"
          className="flex flex-col gap-2 border-t border-line pt-3"
        >
          <label className="ed-field">
            {t("editor.menu.sectionName")}
            <input className="ed-input" name="name" required maxLength={80} lang={lang} placeholder={t("editor.menu.sectionPlaceholder")} data-testid="section-name" />
          </label>
        </ActionForm>
      </section>

      <section className="ed-card" aria-labelledby="menu-pdf">
        <h2 id="menu-pdf" className="font-semibold">{t("editor.menu.pdfTitle")}</h2>
        <MenuFileUploader
          mode="pdf"
          profileId={profile.id}
          tileId={tile.id}
          currentUrl={menu.pdfPath ? menuFileUrl("menu-files", menu.pdfPath) : null}
          supabaseUrl={env.NEXT_PUBLIC_SUPABASE_URL}
          publishableKey={env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY}
          labels={uploaderLabels("pdf")}
        />
      </section>

      <MenuOnline profileId={profile.id} tileId={tile.id} url={onlineUrl} t={t} />

      <section className="ed-card" aria-labelledby="menu-note">
        <h2 id="menu-note" className="font-semibold">{t("editor.menu.noteTitle")}</h2>
        <ActionForm action={saveMenuNote.bind(null, profile.id, tile.id)} submitLabel={t("editor.save")} pendingLabel={t("editor.saving")} testId="menu-note-form">
          <label className="ed-field">
            <span className="ed-hint">{t("editor.menu.noteHint")}</span>
            <textarea className="ed-input" name="note" rows={3} maxLength={500} lang={lang} defaultValue={textIn(menu.note, lang)} data-testid="menu-note" />
          </label>
        </ActionForm>
      </section>

      <Link href={`/app/p/${profile.id}/icone/${tile.id}`} className="ed-button" data-variant="soft" data-testid="menu-tile-edit">
        {t("editor.menu.tileSettings")}
      </Link>
    </div>
  );
}
