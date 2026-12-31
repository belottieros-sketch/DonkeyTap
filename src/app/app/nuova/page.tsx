import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { TileIcon } from "@/components/phone-screen/tile-icon";
import { editorTranslator, getMemberships, requireUser, textIn } from "@/lib/editor/context";
import { TEMPLATE_ICON } from "@/lib/editor/templates";
import { LOCALES, LOCALE_NAMES } from "@/lib/i18n/config";
import { TERRITORY_COLUMNS, type Territory } from "@/lib/territories";
import { TerritorySelect } from "@/components/editor/territory-select";

import { createProfile } from "../actions";
import { LoadingBlock } from "../loading-block";
import { NameAndSlug } from "./slug-field";

type Room = { can_add: boolean; contact_email: string | null };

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
  // Limite di pagine: le organizzazioni piene non si offrono (decisione del 2026-12-24).
  const rooms = await Promise.all(
    memberships.map(async (m) => (await supabase.rpc("profile_room", { p_org: m.organizationId })).data as Room | null),
  );
  const open = memberships.filter((_, i) => rooms[i]?.can_add !== false);
  if (open.length === 0) {
    const email = rooms.find((r) => r?.contact_email)?.contact_email;
    return (
      <div className="ed-page">
        <h1 className="text-2xl font-bold">{t("editor.newPage")}</h1>
        <div className="ed-card" data-testid="page-limit">
          <h2 className="text-lg font-semibold">{t("editor.newPageForm.limitTitle")}</h2>
          <p className="text-muted">{t("editor.newPageForm.limitText")}</p>
          {email ? (
            <a
              className="ed-button"
              data-testid="page-limit-contact"
              href={`mailto:${email}?subject=${encodeURIComponent(t("editor.newPageForm.limitSubject"))}`}
            >
              {t("editor.newPageForm.limitContact")}
            </a>
          ) : null}
          {email ? <p className="ed-hint">{email}</p> : null}
          <Link className="ed-link" href="/app">
            {t("editor.newPageForm.limitBack")}
          </Link>
        </div>
      </div>
    );
  }
  const [{ data: templates }, { data: territories }] = await Promise.all([
    supabase.from("templates").select("key, names").eq("active", true).order("position"),
    supabase.from("territories").select(TERRITORY_COLUMNS).eq("active", true),
  ]);

  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.newPage")}</h1>
      <div className="ed-card">
        <ActionForm action={createProfile} submitLabel={t("editor.newPageForm.create")} pendingLabel={t("editor.saving")} testId="new-page-form">
          {open.length > 1 ? (
            <label className="ed-field">
              {t("editor.organization")}
              <select className="ed-input" name="organization">
                {open.map((m) => (
                  <option key={m.organizationId} value={m.organizationId}>
                    {m.organization.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <input type="hidden" name="organization" value={open[0].organizationId} />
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
          <TerritorySelect
            territories={(territories ?? []) as Territory[]}
            value={null}
            lang={locale}
            country={open[0].organization.country}
            label={t("editor.details.territory")}
            none={t("editor.details.territoryNone")}
            hint={t("editor.details.territoryHint")}
          />
          {/* T7 (L12): chi arriva da Linktree porta dentro i suoi link appena creata la pagina. */}
          <label className="ed-field">
            {t("create.linktree")}
            <input className="ed-input" name="linktree" inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="linktr.ee/…" data-testid="page-linktree" />
            <span className="ed-hint">{t("create.linktreeHint")}</span>
          </label>
        </ActionForm>
      </div>
    </div>
  );
}
