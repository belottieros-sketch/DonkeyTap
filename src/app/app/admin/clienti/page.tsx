import Link from "next/link";
import { Suspense } from "react";
import { ChevronRight } from "lucide-react";

import { requireAdmin } from "@/lib/editor/admin";
import { editorTranslator } from "@/lib/editor/context";
import { CUSTOMER_FILTERS, money, pickCustomerFilter } from "@/lib/billing";

import { LoadingBlock } from "../../loading-block";
import { AdminNav } from "../admin-nav";
import { day } from "../dash-parts";

/* Clienti (docs/PIANO-PANORAMICA.md): una riga per organizzazione, con piano, pagine, statistiche e date. */

type Customer = {
  id: string;
  name: string;
  owner_email: string | null;
  created_at: string;
  plan_key: string | null;
  sub_amount_cents: number | null;
  sub_currency: string | null;
  sub_period: "monthly" | "yearly" | null;
  pages: number;
  published: number;
  profile_limit: number | null;
  scans_30: number;
  taps_30: number;
  first_published: string | null;
  last_activity: string | null;
};

export default function Page({ searchParams }: PageProps<"/app/admin/clienti">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Customers searchParams={searchParams} />
    </Suspense>
  );
}

async function Customers({ searchParams }: Pick<PageProps<"/app/admin/clienti">, "searchParams">) {
  const query = await searchParams;
  const filter = pickCustomerFilter(query.filtro);
  const q = typeof query.q === "string" ? query.q.slice(0, 80) : "";
  const { supabase } = await requireAdmin("/app/admin/clienti");
  const [{ t, locale }, { data, error }] = await Promise.all([
    editorTranslator(),
    supabase.rpc("admin_list_customers", { p_filter: filter, p_search: q, p_limit: 300 }),
  ]);
  if (error) throw new Error(`Clienti non disponibili: ${error.message}`);
  const rows = (data ?? []) as Customer[];
  const n = new Intl.NumberFormat(locale);
  const href = (f: string) => `/app/admin/clienti?filtro=${f}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.adm.nav.home")}</h1>
      <AdminNav t={t} current="/app/admin/clienti" />
      <section className="ed-card flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t("editor.adm.cust.title")}</h2>
        <form className="flex gap-2" action="/app/admin/clienti">
          <input type="hidden" name="filtro" value={filter} />
          <label className="sr-only" htmlFor="customer-q">
            {t("editor.adm.cust.search")}
          </label>
          <input id="customer-q" name="q" defaultValue={q} placeholder={t("editor.adm.cust.search")} className="ed-input min-w-0 flex-1" data-testid="customer-search" />
          <button type="submit" className="ed-button">
            {t("editor.adm.cust.searchButton")}
          </button>
        </form>
        <nav className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="customer-filters">
          {CUSTOMER_FILTERS.map((f) => (
            <Link key={f} href={href(f)} className="ed-button" data-variant={f === filter ? undefined : "soft"} aria-current={f === filter ? "page" : undefined}>
              {t(`editor.adm.cust.filters.${f}`)}
            </Link>
          ))}
        </nav>
      </section>
      <section className="ed-card">
        {rows.length === 0 ? (
          <p className="text-muted">{t("editor.adm.cust.empty")}</p>
        ) : (
          <ul className="divide-y divide-line" data-testid="customer-list">
            {rows.map((c) => (
              <li key={c.id}>
                <Link href={`/app/admin/clienti/${c.id}`} className="ed-link">
                  <span className="flex min-w-0 flex-col gap-0.5">
                    <span className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold break-words">{c.name}</span>
                      <span className="ed-badge">
                        {c.plan_key
                          ? `${c.plan_key.toUpperCase()} · ${money(c.sub_amount_cents ?? 0, c.sub_currency ?? "EUR", locale)} / ${t(`editor.adm.cust.sub.${c.sub_period ?? "yearly"}`)}`
                          : t("editor.adm.cust.free")}
                      </span>
                    </span>
                    {c.owner_email ? <span className="text-sm break-all text-muted">{c.owner_email}</span> : null}
                    <span className="text-sm text-muted tabular-nums">
                      {c.profile_limit === null
                        ? t("editor.adm.cust.pagesNoLimit", { used: c.pages })
                        : t("editor.adm.cust.pages", { used: c.pages, limit: c.profile_limit })}
                      {" · "}
                      {t("editor.adm.cust.stats", { scans: n.format(c.scans_30), taps: n.format(c.taps_30) })}
                    </span>
                    <span className="text-xs text-muted">
                      {t("editor.adm.cust.joined", { date: day(c.created_at, locale) })} ·{" "}
                      {t("editor.adm.cust.lastActivity", { date: c.last_activity ? day(c.last_activity, locale) : t("editor.adm.cust.never") })}
                    </span>
                  </span>
                  <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
