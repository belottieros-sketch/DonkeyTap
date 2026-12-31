import Link from "next/link";
import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { DraftSourceArea } from "@/components/editor/live/live-context";
import { editorTranslator, requireProfile, textIn } from "@/lib/editor/context";
import { publicEnv } from "@/lib/env";
import { LOCALE_NAMES } from "@/lib/i18n/config";
import { logoUrl } from "@/lib/public-screen";
import { TERRITORY_COLUMNS, type Territory } from "@/lib/territories";
import { TerritorySelect } from "@/components/editor/territory-select";

import { saveDetails } from "../../../actions";
import { LoadingBlock } from "../../../loading-block";
import { LogoUploader } from "./logo-uploader";

export default function Page({ params }: PageProps<"/app/p/[id]/dati">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Details params={params} />
    </Suspense>
  );
}

async function Details({ params }: { params: PageProps<"/app/p/[id]/dati">["params"] }) {
  const { id } = await params;
  const [{ supabase, profile }, { t, locale }] = await Promise.all([requireProfile(id, `/app/p/${id}/dati`), editorTranslator()]);
  const lang = profile.defaultLanguage;
  const [{ data: siblings }, { data: territories }, { data: place }] = await Promise.all([
    supabase.from("profiles").select("id, name, default_language").eq("organization_id", profile.organizationId).neq("id", profile.id).order("created_at"),
    supabase.from("territories").select(TERRITORY_COLUMNS).eq("active", true),
    supabase.from("profiles").select("territory_id, organizations(country)").eq("id", profile.id).single(),
  ]);
  const placeRow = place as { territory_id: string | null; organizations: { country: string } | null } | null;
  const env = publicEnv();

  return (
    <div className="ed-page">
      <Link href={`/app/p/${profile.id}`} className="text-sm font-semibold text-muted">
        ← {textIn(profile.name, lang)}
      </Link>
      <h1 className="text-2xl font-bold">{t("editor.hub.details")}</h1>

      <section className="ed-card">
        <h2 className="font-semibold">{t("editor.details.logo")}</h2>
        <LogoUploader
          profileId={profile.id}
          currentUrl={logoUrl(profile.logoPath)}
          supabaseUrl={env.NEXT_PUBLIC_SUPABASE_URL}
          publishableKey={env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY}
          labels={{
            choose: t("editor.details.logoChoose"),
            uploading: t("editor.details.logoUploading"),
            remove: t("editor.details.logoRemove"),
            hint: t("editor.details.logoHint"),
            tooBig: t("editor.details.logoTooBig"),
            type: t("editor.details.logoType"),
            error: t("editor.details.logoError"),
          }}
        />
      </section>

      <section className="ed-card">
        <p className="ed-hint">{t("editor.details.languageNote", { language: LOCALE_NAMES[lang] })}</p>
        <DraftSourceArea source={{ mode: "details" }}>
        <ActionForm action={saveDetails.bind(null, profile.id)} submitLabel={t("editor.save")} pendingLabel={t("editor.saving")} testId="details-form">
          <label className="ed-field">
            {t("editor.details.name")}
            <input className="ed-input" name="name" required maxLength={80} defaultValue={profile.name[lang] ?? ""} lang={lang} data-testid="details-name" />
          </label>
          <label className="ed-field">
            {t("editor.details.tagline")}
            <input className="ed-input" name="tagline" maxLength={140} defaultValue={profile.tagline[lang] ?? ""} lang={lang} data-testid="details-tagline" />
          </label>
          <label className="ed-field">
            {t("editor.newPageForm.slug")}
            <input
              className="ed-input"
              name="slug"
              required
              pattern="[a-z0-9-]{3,40}"
              autoCapitalize="none"
              spellCheck={false}
              defaultValue={profile.slug}
              data-testid="details-slug"
            />
          </label>
          <TerritorySelect
            territories={(territories ?? []) as Territory[]}
            value={placeRow?.territory_id ?? null}
            lang={locale}
            country={placeRow?.organizations?.country}
            label={t("editor.details.territory")}
            none={t("editor.details.territoryNone")}
            hint={t("editor.details.territoryHint")}
          />
          {siblings && siblings.length > 0 ? (
            <label className="ed-field">
              {t("editor.details.showcase")}
              <select className="ed-input" name="showcase" defaultValue={profile.showcaseProfileId ?? ""}>
                <option value="">{t("editor.details.showcaseNone")}</option>
                {siblings.map((s) => (
                  <option key={s.id} value={s.id}>
                    {textIn(s.name, s.default_language)}
                  </option>
                ))}
              </select>
              <span className="ed-hint">{t("editor.details.showcaseHint")}</span>
            </label>
          ) : null}
        </ActionForm>
        </DraftSourceArea>
      </section>
    </div>
  );
}
