import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { TileIcon } from "@/components/phone-screen/tile-icon";
import { editorTranslator, requireProfile, textIn } from "@/lib/editor/context";
import { TEMPLATE_ICON } from "@/lib/editor/templates";

import { changeTemplate } from "../../../actions";
import { LoadingBlock } from "../../../loading-block";

/*
 * Tipo di pagina (docs/PIANO-TIPO.md): il titolare cambia il modello senza
 * ricreare la pagina. Icone, stile, indirizzo, QR e statistiche restano.
 */
export default function Page({ params }: PageProps<"/app/p/[id]/tipo">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Kind params={params} />
    </Suspense>
  );
}

async function Kind({ params }: { params: PageProps<"/app/p/[id]/tipo">["params"] }) {
  const { id } = await params;
  const [{ supabase, profile }, { t, locale }] = await Promise.all([requireProfile(id, `/app/p/${id}/tipo`), editorTranslator()]);
  if (profile.role !== "owner") notFound();
  const { data: templates } = await supabase.from("templates").select("key, names").eq("active", true).order("position");
  const current = profile.template ?? templates?.[0]?.key;

  return (
    <div className="ed-page">
      <Link href={`/app/p/${profile.id}`} className="text-sm font-semibold text-muted">
        ← {textIn(profile.name, profile.defaultLanguage)}
      </Link>
      <h1 className="text-2xl font-bold">{t("editor.kind.title")}</h1>
      <div className="ed-card">
        <ActionForm
          action={changeTemplate.bind(null, profile.id)}
          submitLabel={t("editor.kind.submit")}
          pendingLabel={t("editor.saving")}
          testId="kind-form"
        >
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 font-semibold">{t("editor.newPageForm.template")}</legend>
            {(templates ?? []).map((tpl) => (
              <label key={tpl.key} className="ed-choice">
                <input type="radio" name="template" value={tpl.key} defaultChecked={tpl.key === current} required data-testid={`kind-${tpl.key}`} />
                <TileIcon name={TEMPLATE_ICON[tpl.key] ?? "globe"} className="size-5" />
                <span className="font-medium">{textIn(tpl.names, locale)}</span>
              </label>
            ))}
          </fieldset>
          <p className="ed-hint">{t("editor.kind.keeps")}</p>
          <p className="ed-hint">{t("editor.kind.rental")}</p>
        </ActionForm>
        <Link href={`/app/p/${profile.id}/icone`} className="ed-link text-sm font-semibold" data-testid="kind-tiles">
          {t("editor.kind.toTiles")}
        </Link>
      </div>
    </div>
  );
}
