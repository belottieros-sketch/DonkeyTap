import Link from "next/link";
import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { DraftSourceArea } from "@/components/editor/live/live-context";
import { editorTranslator, requireProfile, textIn } from "@/lib/editor/context";

import { saveLook } from "../../../actions";
import { LoadingBlock } from "../../../loading-block";

export default function Page({ params }: PageProps<"/app/p/[id]/aspetto">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Look params={params} />
    </Suspense>
  );
}

async function Look({ params }: { params: PageProps<"/app/p/[id]/aspetto">["params"] }) {
  const { id } = await params;
  const [{ supabase, profile }, { t, locale }] = await Promise.all([requireProfile(id, `/app/p/${id}/aspetto`), editorTranslator()]);
  const [{ data: backgrounds }, { data: themes }, { data: premium }, { data: warn }] = await Promise.all([
    supabase.from("backgrounds").select("key, names, image, premium").eq("active", true).order("position"),
    supabase.from("themes").select("key, names, accent").eq("active", true).order("position"),
    supabase.rpc("profile_has_module", { target_profile: profile.id, module: "custom_background" }),
    supabase.from("profiles").select("content_warning").eq("id", profile.id).maybeSingle(),
  ]);
  const available = (backgrounds ?? []).filter((b) => !b.premium || premium === true || b.key === profile.background);

  return (
    <div className="ed-page">
      <Link href={`/app/p/${profile.id}`} className="text-sm font-semibold text-muted">
        ← {textIn(profile.name, profile.defaultLanguage)}
      </Link>
      <h1 className="text-2xl font-bold">{t("editor.hub.look")}</h1>
      <DraftSourceArea source={{ mode: "look" }}>
      <ActionForm action={saveLook.bind(null, profile.id)} submitLabel={t("editor.save")} pendingLabel={t("editor.saving")} testId="look-form">
        <fieldset className="ed-card">
          <legend className="sr-only">{t("editor.look.background")}</legend>
          <h2 className="font-semibold" aria-hidden="true">
            {t("editor.look.background")}
          </h2>
          <div className="ed-thumb-grid">
            {available.map((bg) => (
              <label key={bg.key} className="ed-thumb">
                <input type="radio" name="background" value={bg.key} defaultChecked={bg.key === profile.background} className="sr-only" data-testid={`bg-${bg.key}`} />
                {/* eslint-disable-next-line @next/next/no-img-element -- miniatura dello sfondo */}
                <img src={bg.image} alt="" loading="lazy" />
                <span>
                  {textIn(bg.names, locale)}
                  {bg.premium ? ` · ${t("editor.look.premium")}` : ""}
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="ed-card">
          <legend className="sr-only">{t("editor.look.theme")}</legend>
          <h2 className="font-semibold" aria-hidden="true">
            {t("editor.look.theme")}
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {(themes ?? []).map((theme) => (
              <label key={theme.key} className="ed-choice">
                <input type="radio" name="theme" value={theme.key} defaultChecked={theme.key === profile.theme} />
                <span aria-hidden="true" className="size-5 shrink-0 rounded-full" style={{ background: theme.accent }} />
                <span className="min-w-0 truncate">{textIn(theme.names, locale)}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="ed-card">
          <legend className="sr-only">{t("editor.look.bar")}</legend>
          <h2 className="font-semibold" aria-hidden="true">
            {t("editor.look.bar")}
          </h2>
          <p className="ed-hint">{t("editor.look.barHint")}</p>
          <label className="ed-check">
            <input type="checkbox" name="bar_save" defaultChecked={profile.barSave} data-testid="bar-save" />
            {t("editor.look.barSave")}
          </label>
          <label className="ed-check">
            <input type="checkbox" name="bar_share" defaultChecked={profile.barShare} data-testid="bar-share" />
            {t("editor.look.barShare")}
          </label>
        </fieldset>
        <fieldset className="ed-card">
          {/* T7 (L4): avviso prima di tutta la pagina. */}
          <legend className="sr-only">{t("editor.look.warning")}</legend>
          <h2 className="font-semibold" aria-hidden="true">
            {t("editor.look.warning")}
          </h2>
          <p className="ed-hint">{t("editor.look.warningHint")}</p>
          <select className="ed-input" name="content_warning" defaultValue={warn?.content_warning ?? ""} aria-label={t("editor.look.warning")} data-testid="profile-warning">
            <option value="">{t("editor.tiles.warningNone")}</option>
            <option value="adult">{t("editor.tiles.warningAdult")}</option>
            <option value="sensitive">{t("editor.tiles.warningSensitive")}</option>
          </select>
        </fieldset>
      </ActionForm>
      </DraftSourceArea>
    </div>
  );
}
