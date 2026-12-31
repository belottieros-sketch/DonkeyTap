import Link from "next/link";
import { Suspense } from "react";

import { ActionForm } from "@/components/editor/action-form";
import { requireAdmin } from "@/lib/editor/admin";
import { editorTranslator } from "@/lib/editor/context";
import type { Translator } from "@/lib/i18n/translator";
import { territoryName } from "@/lib/territories";

import { LoadingBlock } from "../../loading-block";
import { AdminNav } from "../admin-nav";
import { adminEndTerritoryAgent, adminSetTerritoryAgent } from "../territory-actions";

/*
 * Territori (docs/PIANO-TERRITORI.md): paese → regione → provincia, con
 * l'agente di ogni zona e la sua percentuale. Un agente per zona; dove non c'è
 * agente la quota resta all'azienda.
 */

type Row = {
  id: string;
  code: string;
  level: "country" | "region" | "province";
  parent_id: string | null;
  name: string;
  names: Record<string, string>;
  pages: number;
  agent_id: string | null;
  partner_id: string | null;
  partner_code: string | null;
  partner_email: string | null;
  percent: number | null;
  starts_on: string | null;
};
type Partner = { id: string; email: string; kind: string; code: string; active: boolean };

export default function Page({ searchParams }: PageProps<"/app/admin/territori">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Territories searchParams={searchParams} />
    </Suspense>
  );
}

function Zone({ row, partners, t, locale }: { row: Row; partners: Partner[]; t: Translator; locale: string }) {
  return (
    <details className="rounded-xl border border-line p-3" data-testid={`zone-${row.code}`}>
      <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-2">
        <span className="min-w-0 break-words font-semibold">{territoryName(row, locale)}</span>
        <span className="text-sm text-muted">
          {t("editor.adm.terr.pages", { count: row.pages })} ·{" "}
          {row.agent_id ? (
            <span className="font-semibold text-[#00706b] dark:text-[#2cc2b6]">
              {row.partner_email ?? row.partner_code} · {Number(row.percent)} %
            </span>
          ) : (
            t("editor.adm.terr.noAgent")
          )}
        </span>
      </summary>
      <div className="mt-3 flex flex-col gap-3">
        <ActionForm
          action={adminSetTerritoryAgent.bind(null, row.id)}
          submitLabel={row.agent_id ? t("editor.adm.terr.change") : t("editor.adm.terr.assign")}
          pendingLabel={t("editor.saving")}
          testId={`zone-form-${row.code}`}
        >
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="ed-field sm:col-span-3">
              {t("editor.adm.terr.agent")}
              <select name="partner" className="ed-input" defaultValue={row.partner_id ?? ""} required>
                <option value="" disabled>
                  {t("editor.adm.terr.choose")}
                </option>
                {partners.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.email} · {p.code}
                  </option>
                ))}
              </select>
            </label>
            <label className="ed-field">
              {t("editor.adm.terr.percent")}
              <input name="percent" inputMode="decimal" required className="ed-input" defaultValue={row.percent ? String(Number(row.percent)) : ""} />
            </label>
            <label className="ed-field sm:col-span-2">
              {t("editor.adm.terr.from")}
              <input type="date" name="starts" className="ed-input" defaultValue={new Date().toISOString().slice(0, 10)} />
            </label>
          </div>
        </ActionForm>
        {row.agent_id ? (
          <>
            <p className="ed-hint">{t("editor.adm.terr.since", { date: row.starts_on ?? "" })}</p>
            <ActionForm action={adminEndTerritoryAgent.bind(null, row.agent_id)} submitLabel={t("editor.adm.terr.remove")} pendingLabel={t("editor.saving")} variant="danger" />
          </>
        ) : null}
      </div>
    </details>
  );
}

async function Territories({ searchParams }: Pick<PageProps<"/app/admin/territori">, "searchParams">) {
  const query = await searchParams;
  const { supabase } = await requireAdmin("/app/admin/territori");
  const { data: countries } = await supabase.from("territories").select("country, name, names").eq("level", "country").eq("active", true).order("country");
  const list = (countries ?? []) as { country: string; name: string; names: Record<string, string> }[];
  const country = list.find((c) => c.country === query.paese)?.country ?? list.find((c) => c.country === "ES")?.country ?? list[0]?.country ?? "ES";
  const [{ t, locale }, rowsRes, partnersRes] = await Promise.all([
    editorTranslator(),
    supabase.rpc("admin_territories", { p_country: country }),
    supabase.rpc("admin_list_partners"),
  ]);
  if (rowsRes.error) throw new Error(`Territori non disponibili: ${rowsRes.error.message}`);
  const rows = (rowsRes.data ?? []) as Row[];
  const partners = ((partnersRes.data ?? []) as Partner[]).filter((p) => p.active);
  const top = rows.find((r) => r.level === "country");
  const regions = rows.filter((r) => r.level === "region");

  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.adm.nav.home")}</h1>
      <AdminNav t={t} current="/app/admin/territori" />
      <section className="ed-card flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t("editor.adm.terr.title")}</h2>
        <p className="text-sm text-muted">{t("editor.adm.terr.intro")}</p>
        <nav className="flex flex-wrap gap-2" data-testid="territory-countries">
          {list.map((c) => (
            <Link
              key={c.country}
              href={`/app/admin/territori?paese=${c.country}`}
              className="ed-button"
              data-variant={c.country === country ? undefined : "soft"}
              aria-current={c.country === country ? "page" : undefined}
            >
              {territoryName(c, locale)}
            </Link>
          ))}
        </nav>
        {partners.length === 0 ? <p className="ed-message">{t("editor.adm.terr.noPartners")}</p> : null}
      </section>
      {top ? (
        <section className="ed-card flex flex-col gap-2">
          <h2 className="font-semibold">{t("editor.adm.terr.country")}</h2>
          <Zone row={top} partners={partners} t={t} locale={locale} />
        </section>
      ) : null}
      <section className="ed-card flex flex-col gap-3" aria-labelledby="regions-title">
        <h2 id="regions-title" className="font-semibold">
          {t("editor.adm.terr.regions")}
        </h2>
        {regions.map((r) => {
          const provinces = rows.filter((p) => p.parent_id === r.id);
          return (
            <div key={r.id} className="flex flex-col gap-2">
              <Zone row={r} partners={partners} t={t} locale={locale} />
              {provinces.length > 0 ? (
                <div className="ml-4 flex flex-col gap-2 border-l border-line pl-3">
                  {provinces.map((p) => (
                    <Zone key={p.id} row={p} partners={partners} t={t} locale={locale} />
                  ))}
                </div>
              ) : null}
            </div>
          );
        })}
      </section>
    </div>
  );
}
