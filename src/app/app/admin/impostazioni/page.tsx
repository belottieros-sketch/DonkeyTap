import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { requireAdmin } from "@/lib/editor/admin";
import { editorTranslator } from "@/lib/editor/context";
import { parsePlans } from "@/lib/site/plans";

import { LoadingBlock } from "../../loading-block";
import { adminDeletePlanPrice, adminSavePlan, adminSavePlanPrice, adminSaveSettings } from "../admin-actions";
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
  const [{ t }, { data }, plansResult] = await Promise.all([
    editorTranslator(),
    supabase.rpc("admin_get_settings"),
    supabase.rpc("admin_get_plans"),
  ]);
  const visible = new Map<string, boolean>(
    Array.isArray(plansResult.data)
      ? (plansResult.data as { key: string; visible: boolean }[]).map((row) => [row.key, row.visible === true])
      : [],
  );
  const plans = parsePlans(plansResult.data);
  const units = (value: number) => (value / 100).toFixed(value % 100 === 0 ? 0 : 2);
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
      <div className="ed-card" data-testid="plans-admin">
        <h2 className="text-lg font-semibold">{t("editor.adm.plans.title")}</h2>
        <p className="text-muted">{t("editor.adm.plans.intro")}</p>
        {plans.map((plan) => (
          <section key={plan.key} className="flex flex-col gap-3 border-t pt-4" data-testid={`plan-admin-${plan.key}`}>
            <h3 className="font-semibold capitalize">{plan.key}</h3>
            <ActionForm
              action={adminSavePlan.bind(null, plan.key)}
              submitLabel={t("editor.adm.pages.save")}
              pendingLabel={t("editor.saving")}
              variant="soft"
            >
              <label className="ed-check">
                <input type="checkbox" name="visible" defaultChecked={visible.get(plan.key) !== false} />
                {t("editor.adm.plans.visible")}
              </label>
              <label className="ed-field">
                {t("editor.adm.plans.pages")}
                <input
                  type="number"
                  name="max_profiles"
                  min={1}
                  max={1000}
                  inputMode="numeric"
                  className="ed-input"
                  defaultValue={plan.maxProfiles ?? ""}
                />
                <span className="ed-hint">{t("editor.adm.plans.pagesHint")}</span>
              </label>
            </ActionForm>
            {plan.contactOnly ? (
              <p className="ed-hint">{t("editor.adm.plans.contactOnly")}</p>
            ) : (
              <>
                {plan.prices.map((price) => (
                  <div key={price.currency} className="flex flex-col gap-2 rounded-xl border p-3">
                    <ActionForm
                      action={adminSavePlanPrice.bind(null, plan.key)}
                      submitLabel={t("editor.adm.pages.save")}
                      pendingLabel={t("editor.saving")}
                      variant="soft"
                      testId={`plan-price-${plan.key}-${price.currency}`}
                    >
                      <input type="hidden" name="currency" value={price.currency} />
                      <p className="font-semibold">{price.currency}</p>
                      <label className="ed-field">
                        {t("editor.adm.plans.yearly")}
                        <input name="yearly" inputMode="decimal" required className="ed-input" defaultValue={units(price.yearly)} />
                      </label>
                      <label className="ed-field">
                        {t("editor.adm.plans.monthly")}
                        <input name="monthly" inputMode="decimal" required className="ed-input" defaultValue={units(price.monthly)} />
                      </label>
                    </ActionForm>
                    <ActionForm
                      action={adminDeletePlanPrice.bind(null, plan.key, price.currency)}
                      submitLabel={t("editor.adm.plans.remove", { currency: price.currency })}
                      pendingLabel={t("editor.saving")}
                      variant="danger"
                    />
                  </div>
                ))}
                <ActionForm
                  action={adminSavePlanPrice.bind(null, plan.key)}
                  submitLabel={t("editor.adm.plans.add")}
                  pendingLabel={t("editor.saving")}
                  variant="soft"
                  testId={`plan-price-add-${plan.key}`}
                >
                  <label className="ed-field">
                    {t("editor.adm.plans.currency")}
                    <input name="currency" maxLength={3} required className="ed-input uppercase" placeholder="CHF" />
                    <span className="ed-hint">{t("editor.adm.plans.currencyHint")}</span>
                  </label>
                  <label className="ed-field">
                    {t("editor.adm.plans.yearly")}
                    <input name="yearly" inputMode="decimal" required className="ed-input" />
                  </label>
                  <label className="ed-field">
                    {t("editor.adm.plans.monthly")}
                    <input name="monthly" inputMode="decimal" required className="ed-input" />
                  </label>
                </ActionForm>
              </>
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
