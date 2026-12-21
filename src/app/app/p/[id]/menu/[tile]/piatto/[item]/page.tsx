import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";

import { ActionForm } from "@/components/editor/action-form";
import { editorTranslator, textIn } from "@/lib/editor/context";
import { publicEnv } from "@/lib/env";
import { menuFileUrl } from "@/lib/menu/menu-data";

import { deleteItem, moveItem, saveItem } from "../../../../../../menu-actions";
import { LoadingBlock } from "../../../../../../loading-block";
import { loadMenuEditor } from "../../context";
import { MenuFileUploader } from "../../menu-file-uploader";

export default function Page(props: PageProps<"/app/p/[id]/menu/[tile]/piatto/[item]">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <EditItem {...props} />
    </Suspense>
  );
}

/** Prezzo nel campo: 12,5 → "12,50" con il separatore della lingua del profilo. */
function priceField(cents: number | null, lang: string): string {
  if (cents === null) return "";
  const value = (cents / 100).toFixed(2);
  return lang === "en" ? value : value.replace(".", ",");
}

async function EditItem({ params, searchParams }: PageProps<"/app/p/[id]/menu/[tile]/piatto/[item]">) {
  const [{ id, tile: tileId, item: itemId }, query] = await Promise.all([params, searchParams]);
  const [{ profile, tile, sections, items, allergens }, { t }] = await Promise.all([loadMenuEditor(id, tileId), editorTranslator()]);
  const isNew = itemId === "nuovo";
  const item = isNew ? null : items.find((i) => i.id === itemId);
  if (!isNew && !item) notFound();
  if (sections.length === 0) notFound();
  const lang = profile.defaultLanguage;
  const sectionId = item?.section_id ?? (typeof query.sezione === "string" && sections.some((s) => s.id === query.sezione) ? query.sezione : sections[0].id);
  const siblings = item ? items.filter((i) => i.section_id === item.section_id) : [];
  const index = item ? siblings.findIndex((i) => i.id === item.id) : -1;
  const back = `/app/p/${profile.id}/menu/${tile.id}`;
  const env = publicEnv();

  return (
    <div className="ed-page">
      <Link href={`${back}#s-${sectionId}`} className="text-sm font-semibold text-muted">
        ← {textIn(tile.label, lang)}
      </Link>
      <h1 className="dt-break text-2xl font-bold">{item ? textIn(item.name, lang) : t("editor.menu.newItem")}</h1>

      <section className="ed-card">
        <ActionForm
          action={saveItem.bind(null, profile.id, tile.id, item?.id ?? null)}
          submitLabel={t("editor.save")}
          pendingLabel={t("editor.saving")}
          testId="item-form"
        >
          <label className="ed-field">
            {t("editor.menu.section")}
            <select className="ed-input" name="section" defaultValue={sectionId} data-testid="item-section">
              {sections.map((s) => (
                <option key={s.id} value={s.id}>
                  {textIn(s.name, lang)}
                </option>
              ))}
            </select>
          </label>
          <label className="ed-field">
            {t("editor.menu.name")}
            <input className="ed-input" name="name" required maxLength={80} lang={lang} defaultValue={item ? textIn(item.name, lang) : ""} data-testid="item-name" />
          </label>
          <label className="ed-field">
            {t("editor.menu.description")}
            <textarea className="ed-input" name="description" rows={3} maxLength={300} lang={lang} defaultValue={item ? textIn(item.description, lang) : ""} data-testid="item-description" />
          </label>
          <label className="ed-field">
            {t("editor.menu.price")}
            <input
              className="ed-input"
              name="price"
              inputMode="decimal"
              autoComplete="off"
              placeholder="12,50"
              defaultValue={priceField(item?.price_cents ?? null, lang)}
              data-testid="item-price"
            />
            <span className="ed-hint">{t("editor.menu.priceHint")}</span>
          </label>
          <label className="ed-check">
            <input type="checkbox" name="available" defaultChecked={item?.available ?? true} data-testid="item-available" />
            {t("editor.menu.available")}
          </label>
          <fieldset className="flex flex-col gap-1">
            <legend className="mb-1 font-medium">{t("editor.menu.allergens")}</legend>
            <p className="ed-hint">{t("editor.menu.allergensHint")}</p>
            <div className="grid grid-cols-1 gap-x-3 min-[360px]:grid-cols-2">
              {allergens.map((a) => (
                <label key={a.number} className="ed-check min-w-0">
                  <input type="checkbox" name="allergens" value={a.number} defaultChecked={item?.allergens.includes(a.number) ?? false} data-testid={`allergen-${a.number}`} />
                  <span className="dt-break min-w-0">
                    {a.number}. {textIn(a.names, lang)}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        </ActionForm>
      </section>

      {item ? (
        <>
          <section className="ed-card">
            <h2 className="font-semibold">{t("editor.menu.photo")}</h2>
            <MenuFileUploader
              mode="photo"
              profileId={profile.id}
              tileId={tile.id}
              itemId={item.id}
              currentUrl={item.photo_path ? menuFileUrl("menu-photos", item.photo_path) : null}
              supabaseUrl={env.NEXT_PUBLIC_SUPABASE_URL}
              publishableKey={env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY}
              labels={{
                choose: t("editor.menu.photoChoose"),
                uploading: t("editor.menu.uploading"),
                remove: t("editor.menu.photoRemove"),
                hint: t("editor.menu.photoHint"),
                tooBig: t("editor.menu.photoTooBig"),
                type: t("editor.menu.photoType"),
                error: t("editor.menu.photoError"),
                open: t("editor.menu.pdfOpen"),
              }}
            />
          </section>
          <div className="flex gap-2">
            <form action={moveItem.bind(null, profile.id, tile.id, item.id, "up")} className="flex-1">
              <button type="submit" className="ed-button w-full" data-variant="soft" disabled={index <= 0}>
                <ArrowUp aria-hidden="true" className="size-4" />
                {t("editor.tiles.moveUp")}
              </button>
            </form>
            <form action={moveItem.bind(null, profile.id, tile.id, item.id, "down")} className="flex-1">
              <button type="submit" className="ed-button w-full" data-variant="soft" disabled={index === siblings.length - 1}>
                <ArrowDown aria-hidden="true" className="size-4" />
                {t("editor.tiles.moveDown")}
              </button>
            </form>
          </div>
          <form action={deleteItem.bind(null, profile.id, tile.id, item.id)}>
            <button type="submit" className="ed-button w-full" data-variant="danger" data-testid="item-delete">
              {t("editor.menu.deleteItem")}
            </button>
          </form>
        </>
      ) : null}
    </div>
  );
}
