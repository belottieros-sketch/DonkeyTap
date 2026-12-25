import Link from "next/link";
import { Suspense } from "react";

import { requireAdmin } from "@/lib/editor/admin";
import { editorTranslator } from "@/lib/editor/context";
import { SITE_SOURCES } from "@/lib/site/origin";
import { SITE_PAGES } from "@/lib/site/routes";
import { pickPeriod, STAT_PERIODS } from "@/lib/stats";

import { LoadingBlock } from "../../loading-block";
import { AdminNav } from "../admin-nav";

/*
 * Admin → Sito (fase 5, docs/PIANO-SITO.md): visite delle pagine del sito e
 * risultati (registrazioni, prime pubblicazioni, licenze, messaggi) per
 * provenienza e campagna. Numeri anonimi, senza cookie.
 */

const KINDS = ["signup", "published", "licence", "contact"] as const;
type Kind = (typeof KINDS)[number];
type SiteStats = {
  days: number;
  visits: number;
  by_page: { page: string; count: number }[];
  by_source: { source: string; count: number }[];
  by_language: { language: string; count: number }[];
  conversions: { kind: Kind; source: string; count: number }[];
  campaigns: ({ campaign: string; visits: number } & Record<Kind, number>)[];
};

export default function Page({ searchParams }: PageProps<"/app/admin/sito">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <AdminSite searchParams={searchParams} />
    </Suspense>
  );
}

function Bars({ rows, label, testId }: { rows: { key: string; count: number }[]; label: (key: string) => string; testId: string }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <ul className="flex flex-col gap-2" data-testid={testId}>
      {rows.map((r) => (
        <li key={r.key} className="flex flex-col gap-1">
          <div className="flex justify-between gap-3 text-sm">
            <span className="break-words">{label(r.key)}</span>
            <span className="font-semibold tabular-nums">{r.count}</span>
          </div>
          <div className="h-2 rounded-full bg-black/5 dark:bg-white/10" aria-hidden="true">
            <div className="h-2 rounded-full bg-[#1FA198]" style={{ width: `${(r.count / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

async function AdminSite({ searchParams }: Pick<PageProps<"/app/admin/sito">, "searchParams">) {
  const query = await searchParams;
  const days = pickPeriod(query.giorni);
  const { supabase } = await requireAdmin("/app/admin/sito");
  const [{ t, locale }, { data, error }] = await Promise.all([editorTranslator(), supabase.rpc("admin_site_stats", { p_days: days })]);
  if (error) throw new Error(`Statistiche del sito non disponibili: ${error.message}`);
  const stats = data as SiteStats;
  const n = new Intl.NumberFormat(locale);
  const pageLabel = (key: string) => {
    const page = SITE_PAGES.find((p) => p === key);
    return page ? t(`editor.adm.site.pages.${page}`) : key;
  };
  const sourceLabel = (key: string) => {
    const source = SITE_SOURCES.find((s) => s === key);
    return source ? t(`editor.adm.site.sources.${source}`) : key;
  };
  const conv = (kind: Kind, source?: string) =>
    stats.conversions.filter((c) => c.kind === kind && (source === undefined || c.source === source)).reduce((sum, c) => sum + c.count, 0);
  const sources = SITE_SOURCES.filter(
    (s) => stats.by_source.some((r) => r.source === s) || stats.conversions.some((c) => c.source === s),
  );

  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.adm.nav.home")}</h1>
      <AdminNav t={t} current="/app/admin/sito" />
      <section className="ed-card flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t("editor.adm.site.title")}</h2>
        <p className="text-sm text-muted">{t("editor.adm.site.intro")}</p>
        <nav aria-label={t("editor.stats.period")} className="flex gap-2" data-testid="site-period">
          {STAT_PERIODS.map((d) => (
            <Link
              key={d}
              href={`/app/admin/sito?giorni=${d}`}
              className="ed-button flex-1"
              data-variant={d === stats.days ? undefined : "soft"}
              aria-current={d === stats.days ? "page" : undefined}
            >
              {t("editor.stats.days", { days: d })}
            </Link>
          ))}
        </nav>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5" data-testid="site-totals">
          <div className="ed-card">
            <dt className="text-sm text-muted">{t("editor.adm.site.visits")}</dt>
            <dd className="text-2xl font-bold tabular-nums" data-testid="site-total-visits">
              {n.format(stats.visits)}
            </dd>
          </div>
          {KINDS.map((kind) => (
            <div key={kind} className="ed-card">
              <dt className="text-sm text-muted">{t(`editor.adm.site.kinds.${kind}`)}</dt>
              <dd className="text-2xl font-bold tabular-nums" data-testid={`site-total-${kind}`}>
                {n.format(conv(kind))}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {stats.visits === 0 && stats.conversions.length === 0 ? (
        <p className="ed-message" role="status" data-testid="site-empty">
          {t("editor.adm.site.empty")}
        </p>
      ) : (
        <>
          <section className="ed-card flex flex-col gap-3">
            <h2 className="text-lg font-semibold">{t("editor.adm.site.bySource")}</h2>
            <div className="overflow-x-auto">
              <table className="w-full text-sm" data-testid="site-sources">
                <thead>
                  <tr className="text-left text-muted">
                    <th scope="col" className="py-1 pr-3 font-semibold">{t("editor.adm.site.source")}</th>
                    <th scope="col" className="py-1 pr-3 text-right font-semibold">{t("editor.adm.site.visits")}</th>
                    {KINDS.map((kind) => (
                      <th key={kind} scope="col" className="py-1 pr-3 text-right font-semibold">
                        {t(`editor.adm.site.kinds.${kind}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {sources.map((s) => (
                    <tr key={s} className="border-t border-black/5 dark:border-white/10">
                      <th scope="row" className="py-2 pr-3 text-left font-normal">{sourceLabel(s)}</th>
                      <td className="py-2 pr-3 text-right tabular-nums">{n.format(stats.by_source.find((r) => r.source === s)?.count ?? 0)}</td>
                      {KINDS.map((kind) => (
                        <td key={kind} className="py-2 pr-3 text-right tabular-nums">
                          {n.format(conv(kind, s))}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="ed-hint">{t("editor.adm.site.sourceHint")}</p>
          </section>

          <section className="ed-card flex flex-col gap-3">
            <h2 className="text-lg font-semibold">{t("editor.adm.site.byPage")}</h2>
            <Bars rows={stats.by_page.map((r) => ({ key: r.page, count: r.count }))} label={pageLabel} testId="site-pages" />
          </section>

          <section className="ed-card flex flex-col gap-3">
            <h2 className="text-lg font-semibold">{t("editor.adm.site.byLanguage")}</h2>
            <Bars rows={stats.by_language.map((r) => ({ key: r.language, count: r.count }))} label={(k) => k.toUpperCase()} testId="site-languages" />
          </section>

          <section className="ed-card flex flex-col gap-3">
            <h2 className="text-lg font-semibold">{t("editor.adm.site.campaigns")}</h2>
            {stats.campaigns.length === 0 ? (
              <p className="text-sm text-muted">{t("editor.adm.site.noCampaigns")}</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm" data-testid="site-campaigns">
                  <thead>
                    <tr className="text-left text-muted">
                      <th scope="col" className="py-1 pr-3 font-semibold">{t("editor.adm.site.campaign")}</th>
                      <th scope="col" className="py-1 pr-3 text-right font-semibold">{t("editor.adm.site.visits")}</th>
                      {KINDS.map((kind) => (
                        <th key={kind} scope="col" className="py-1 pr-3 text-right font-semibold">
                          {t(`editor.adm.site.kinds.${kind}`)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {stats.campaigns.map((c) => (
                      <tr key={c.campaign} className="border-t border-black/5 dark:border-white/10">
                        <th scope="row" className="py-2 pr-3 text-left font-mono font-normal break-all">{c.campaign}</th>
                        <td className="py-2 pr-3 text-right tabular-nums">{n.format(c.visits)}</td>
                        {KINDS.map((kind) => (
                          <td key={kind} className="py-2 pr-3 text-right tabular-nums">
                            {n.format(c[kind])}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <p className="ed-hint">{t("editor.adm.site.campaignHint")}</p>
          </section>
        </>
      )}
    </div>
  );
}
