import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { COST_CATEGORIES, COST_FREQUENCIES, money } from "@/lib/billing";
import { requireAdmin } from "@/lib/editor/admin";
import { editorTranslator } from "@/lib/editor/context";
import type { LeafKeys, Messages, Translator } from "@/lib/i18n/translator";

import { LoadingBlock } from "../../loading-block";
import { AdminNav } from "../admin-nav";
import { adminDeleteCost, adminSaveCost } from "../billing-actions";
import { day } from "../dash-parts";

/* Costi della piattaforma (docs/PIANO-PANORAMICA.md): servono al margine della Panoramica. */

type Cost = {
  id: string;
  name: string;
  category: (typeof COST_CATEGORIES)[number];
  amount_cents: number;
  currency: string;
  frequency: (typeof COST_FREQUENCIES)[number];
  starts_on: string;
  ends_on: string | null;
  note: string;
};

export default function Page() {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Costs />
    </Suspense>
  );
}

function CostFields({ t, cost, testPrefix }: { t: Translator; cost?: Cost; testPrefix: string }) {
  const k = (key: LeafKeys<Messages["editor"]["adm"]["cost"]>) => t(`editor.adm.cost.${key}`);
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <label className="ed-field sm:col-span-2">
        {k("name")}
        <input name="name" required maxLength={120} className="ed-input" defaultValue={cost?.name ?? ""} data-testid={`${testPrefix}-name`} />
      </label>
      <label className="ed-field">
        {k("category")}
        <select name="category" className="ed-input" defaultValue={cost?.category ?? "hosting"}>
          {COST_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {t(`editor.adm.cost.categories.${c}`)}
            </option>
          ))}
        </select>
      </label>
      <label className="ed-field">
        {k("frequency")}
        <select name="frequency" className="ed-input" defaultValue={cost?.frequency ?? "monthly"}>
          {COST_FREQUENCIES.map((f) => (
            <option key={f} value={f}>
              {t(`editor.adm.cost.frequencies.${f}`)}
            </option>
          ))}
        </select>
      </label>
      <label className="ed-field">
        {k("amount")}
        <input name="amount" required inputMode="decimal" className="ed-input" defaultValue={cost ? (cost.amount_cents / 100).toFixed(2) : ""} data-testid={`${testPrefix}-amount`} />
      </label>
      <label className="ed-field">
        {k("currency")}
        <input name="currency" required maxLength={3} className="ed-input uppercase" defaultValue={cost?.currency ?? "EUR"} />
      </label>
      <label className="ed-field">
        {k("starts")}
        <input type="date" name="starts" className="ed-input" defaultValue={cost?.starts_on ?? new Date().toISOString().slice(0, 10)} />
      </label>
      <label className="ed-field">
        {k("ends")}
        <input type="date" name="ends" className="ed-input" defaultValue={cost?.ends_on ?? ""} />
      </label>
      <label className="ed-field sm:col-span-2">
        {k("note")}
        <input name="note" maxLength={500} className="ed-input" defaultValue={cost?.note ?? ""} />
      </label>
    </div>
  );
}

async function Costs() {
  const { supabase } = await requireAdmin("/app/admin/costi");
  const [{ t, locale }, { data }] = await Promise.all([
    editorTranslator(),
    supabase.from("costs").select("*").order("starts_on", { ascending: false }),
  ]);
  const costs = (data ?? []) as Cost[];
  const k = (key: LeafKeys<Messages["editor"]["adm"]["cost"]>) => t(`editor.adm.cost.${key}`);

  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.adm.nav.home")}</h1>
      <AdminNav t={t} current="/app/admin/costi" />
      <section className="ed-card flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{k("title")}</h2>
        <p className="text-sm text-muted">{k("intro")}</p>
        <ActionForm action={adminSaveCost.bind(null, null)} submitLabel={k("add")} pendingLabel={t("editor.saving")} testId="cost-form">
          <CostFields t={t} testPrefix="cost-new" />
        </ActionForm>
      </section>
      <section className="ed-card flex flex-col gap-2" aria-labelledby="costs-title">
        <h2 id="costs-title" className="font-semibold">
          {k("list")}
        </h2>
        {costs.length === 0 ? (
          <p className="text-muted">{k("empty")}</p>
        ) : (
          <ul className="divide-y divide-line" data-testid="cost-list">
            {costs.map((c) => (
              <li key={c.id} className="py-3">
                <details>
                  <summary className="flex cursor-pointer flex-wrap justify-between gap-2">
                    <span className="min-w-0 break-words">
                      <span className="font-semibold">{c.name}</span>{" "}
                      <span className="text-sm text-muted">
                        · {t(`editor.adm.cost.categories.${c.category}`)} · {day(c.starts_on, locale)}
                        {c.ends_on ? ` – ${day(c.ends_on, locale)}` : ""}
                      </span>
                    </span>
                    <span className="font-semibold tabular-nums">
                      {money(c.amount_cents, c.currency, locale)} {t(`editor.adm.cost.frequencies.${c.frequency}`).toLowerCase()}
                    </span>
                  </summary>
                  <div className="mt-3 flex flex-col gap-3">
                    <ActionForm action={adminSaveCost.bind(null, c.id)} submitLabel={k("save")} pendingLabel={t("editor.saving")}>
                      <CostFields t={t} cost={c} testPrefix={`cost-${c.id}`} />
                    </ActionForm>
                    <ActionForm action={adminDeleteCost.bind(null, c.id)} submitLabel={k("delete")} pendingLabel={t("editor.saving")} variant="danger" />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
