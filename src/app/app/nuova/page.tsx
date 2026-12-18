import { redirect } from "next/navigation";
import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { TileIcon } from "@/components/phone-screen/tile-icon";
import { editorTranslator, getMemberships, requireUser, textIn } from "@/lib/editor/context";
import { LOCALES, LOCALE_NAMES } from "@/lib/i18n/config";

import { createProfile } from "../actions";
import { LoadingBlock } from "../loading-block";
import { NameAndSlug } from "./slug-field";

const TEMPLATE_ICON: Record<string, string> = {
  restaurant: "utensils",
  rental: "house",
  municipality: "landmark",
  person: "contact",
  business: "briefcase",
};

export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <NewPage />
    </Suspense>
  );
}

async function NewPage() {
  const { supabase, user } = await requireUser("/app/nuova");
  const [memberships, { t, locale }] = await Promise.all([getMemberships(supabase, user.id), editorTranslator()]);
  if (memberships.length === 0) redirect("/app/benvenuto");
  const { data: templates } = await supabase.from("templates").select("key, names").eq("active", true).order("position");

  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.newPage")}</h1>
      <div className="ed-card">
        <ActionForm action={createProfile} submitLabel={t("editor.newPageForm.create")} pendingLabel={t("editor.saving")} testId="new-page-form">
          {memberships.length > 1 ? (
            <label className="ed-field">
              {t("editor.organization")}
              <select className="ed-input" name="organization">
                {memberships.map((m) => (
                  <option key={m.organizationId} value={m.organizationId}>
                    {m.organization.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <input type="hidden" name="organization" value={memberships[0].organizationId} />
          )}
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 font-semibold">{t("editor.newPageForm.template")}</legend>
            {(templates ?? []).map((tpl, index) => (
              <label key={tpl.key} className="ed-choice">
                <input type="radio" name="template" value={tpl.key} defaultChecked={index === 0} required data-testid={`template-${tpl.key}`} />
                <TileIcon name={TEMPLATE_ICON[tpl.key] ?? "globe"} className="size-5" />
                <span className="font-medium">{textIn(tpl.names, locale)}</span>
              </label>
            ))}
          </fieldset>
          <NameAndSlug
            labels={{
              name: t("editor.newPageForm.name"),
              slug: t("editor.newPageForm.slug"),
              hint: t.raw("editor.newPageForm.slugHint") as string,
            }}
          />
          <label className="ed-field">
            {t("editor.newPageForm.language")}
            <select className="ed-input" name="language" defaultValue={locale}>
              {LOCALES.map((l) => (
                <option key={l} value={l}>
                  {LOCALE_NAMES[l]}
                </option>
              ))}
            </select>
          </label>
        </ActionForm>
      </div>
    </div>
  );
}
