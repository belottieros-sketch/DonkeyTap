import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { requireAdmin } from "@/lib/editor/admin";
import { editorTranslator } from "@/lib/editor/context";

import { LoadingBlock } from "../../loading-block";
import { adminSaveSettings } from "../admin-actions";
import { AdminNav } from "../admin-nav";

/*
 * Impostazioni della registrazione libera (docs/PIANO-REGISTRAZIONE.md):
 * interruttore per chiuderla subito in caso di spam e i limiti. I valori
 * stanno nel database (platform_settings), non nel codice.
 */

export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Settings />
    </Suspense>
  );
}

async function Settings() {
  const { supabase } = await requireAdmin("/app/admin/impostazioni");
  const [{ t }, { data }] = await Promise.all([editorTranslator(), supabase.rpc("admin_get_settings")]);
  const values = (data ?? {}) as Record<string, boolean | number | string>;
  const number = (key: string, label: string, hint: string) => (
    <label className="ed-field">
      {label}
      <input
        type="number"
        name={key}
        min={0}
        max={1000}
        inputMode="numeric"
        required
        className="ed-input"
        defaultValue={String(values[key] ?? "")}
        data-testid={`setting-${key}`}
      />
      <span className="ed-hint">{hint}</span>
    </label>
  );

  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.adm.nav.home")}</h1>
      <AdminNav t={t} current="/app/admin/impostazioni" />
      <div className="ed-card">
        <h2 className="text-lg font-semibold">{t("editor.adm.settings.title")}</h2>
        <p className="text-muted">{t("editor.adm.settings.intro")}</p>
        <ActionForm action={adminSaveSettings} submitLabel={t("editor.adm.pages.save")} pendingLabel={t("editor.saving")} testId="settings-form">
          <label className="ed-check">
            <input type="checkbox" name="open_signup" defaultChecked={values.open_signup === true} data-testid="setting-open_signup" />
            {t("editor.adm.settings.open")}
          </label>
          {number("open_profile_limit", t("editor.adm.settings.pages"), t("editor.adm.settings.pagesHint"))}
          {number("open_signups_per_network_day", t("editor.adm.settings.network"), t("editor.adm.settings.networkHint"))}
          {number("open_signups_per_hour", t("editor.adm.settings.hour"), t("editor.adm.settings.hourHint"))}
          <label className="ed-field">
            {t("editor.adm.settings.contact")}
            <input
              type="email"
              name="contact_email"
              maxLength={190}
              className="ed-input"
              defaultValue={typeof values.contact_email === "string" ? values.contact_email : ""}
              data-testid="setting-contact_email"
            />
            <span className="ed-hint">{t("editor.adm.settings.contactHint")}</span>
          </label>
        </ActionForm>
      </div>
    </div>
  );
}
