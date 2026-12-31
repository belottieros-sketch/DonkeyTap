import Link from "next/link";
import { Suspense } from "react";

import { requireAdmin } from "@/lib/editor/admin";
import { editorTranslator } from "@/lib/editor/context";
import { DASH_PERIODS, money, parseOverview, periodRange, pickDashPeriod } from "@/lib/billing";
import type { LeafKeys, Messages } from "@/lib/i18n/translator";
import { SITE_SOURCES } from "@/lib/site/origin";

import { LoadingBlock } from "../loading-block";
import { AdminNav } from "./admin-nav";
import { Bars, Stat, day } from "./dash-parts";

/*
 * Panoramica del proprietario (docs/PIANO-PANORAMICA.md): economia (fatture,
 * costi, margine, abbonamenti), titolari e pagine, ospiti e web app, uso e
 * provenienza, in una sola chiamata (admin_overview). Importi per valuta.
 */

const SIGNUPS = ["invite", "partner", "gift", "open"] as const;

export default function Page({ searchParams }: PageProps<"/app/admin">) {
  return (
    <Suspense fallback={<LoadingBlock />}>
      <Overview searchParams={searchParams} />
    </Suspense>
  );
}

async function Overview({ searchParams }: Pick<PageProps<"/app/admin">, "searchParams">) {
  const query = await searchParams;
  const period = pickDashPeriod(query.periodo);
  const { supabase } = await requireAdmin("/app/admin");
  // Dopo l'accesso (dati della richiesta): la data di oggi non si prerenderizza.
  const range = periodRange(period);
  const [{ t, locale }, { data, error }] = await Promise.all([
    editorTranslator(),
    supabase.rpc("admin_overview", { p_from: range.from, p_to: range.to }),
  ]);
  if (error) throw new Error(`Panoramica non disponibile: ${error.message}`);
  const o = parseOverview(data);
  const n = new Intl.NumberFormat(locale);
  const k = (key: LeafKeys<Messages["editor"]["adm"]["dash"]>) => `editor.adm.dash.${key}` as const;
  const signupLabel = (key: string) => {
    const s = SIGNUPS.find((x) => x === key);
    return s ? t(`editor.adm.dash.signup.${s}`) : key;
  };
  const originLabel = (key: string) => {
    const s = SITE_SOURCES.find((x) => x === key);
    return s ? t(`editor.adm.site.sources.${s}`) : t(k("unknown"));
  };
  const maxWeek = Math.max(1, ...o.usage.weeks.map((w) => w.scans + w.taps));

  return (
    <div className="ed-page">
      <h1 className="text-2xl font-bold">{t("editor.adm.nav.home")}</h1>
      <AdminNav t={t} current="/app/admin" />

      <section className="ed-card flex flex-col gap-3">
        <h2 className="text-lg font-semibold">{t(k("title"))}</h2>
        <p className="text-sm text-muted">{t(k("intro"))}</p>
        <nav aria-label={t("editor.stats.period")} className="grid grid-cols-2 gap-2 sm:grid-cols-4" data-testid="dash-period">
          {DASH_PERIODS.map((p) => (
            <Link
              key={p}
              href={`/app/admin?periodo=${p}`}
              className="ed-button"
              data-variant={p === period ? undefined : "soft"}
              aria-current={p === period ? "page" : undefined}
            >
              {t(`editor.adm.dash.periods.${p}`)}
            </Link>
          ))}
        </nav>
        <p className="text-sm text-muted tabular-nums">
          {day(o.from, locale)} – {day(o.to, locale)}
        </p>
      </section>

      <section className="ed-card flex flex-col gap-3" aria-labelledby="dash-economy" data-testid="dash-economy">
        <h2 id="dash-economy" className="font-semibold">
          {t(k("economy"))}
        </h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat label={t(k("paying"))} value={n.format(o.paying)} testId="dash-paying" />
        </dl>
        {o.economy.length === 0 ? (
          <p className="text-sm text-muted" data-testid="dash-no-money">
            {t(k("noMoney"))}
          </p>
        ) : (
          o.economy.map((e) => {
            const margin = e.invoiced - e.costs - e.commissions;
            const m = (cents: number) => money(cents, e.currency, locale);
            return (
              <div key={e.currency} className="flex flex-col gap-2" data-testid={`dash-currency-${e.currency}`}>
                <h3 className="text-sm font-semibold text-muted">{e.currency}</h3>
                <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <Stat label={t(k("invoiced"))} value={m(e.invoiced)} testId={`dash-invoiced-${e.currency}`} />
                  <Stat label={t(k("costs"))} value={m(e.costs)} testId={`dash-costs-${e.currency}`} />
                  <Stat label={t(k("margin"))} value={m(margin)} tone={margin < 0 ? "bad" : "good"} testId={`dash-margin-${e.currency}`} />
                  <Stat label={t(k("mrr"))} value={m(e.mrr)} testId={`dash-mrr-${e.currency}`} />
                  <Stat label={t(k("commissions"))} value={m(e.commissions)} testId={`dash-commissions-${e.currency}`} />
                  <Stat label={t(k("commissionsDue"))} value={m(e.commissions_due)} tone={e.commissions_due > 0 ? "bad" : undefined} />
                  <Stat label={t(k("tax"))} value={m(e.tax)} />
                  <Stat label={t(k("collected"))} value={m(e.collected)} />
                  <Stat label={t(k("unpaid"))} value={m(e.unpaid)} tone={e.unpaid > 0 ? "bad" : undefined} />
                </dl>
              </div>
            );
          })
        )}
      </section>

      <section className="ed-card flex flex-col gap-3" aria-labelledby="dash-owners">
        <h2 id="dash-owners" className="font-semibold">
          {t(k("owners"))}
        </h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="dash-owners">
          <Stat label={t(k("organizations"))} value={n.format(o.owners.organizations)} testId="dash-organizations" />
          <Stat label={t(k("new"))} value={n.format(o.owners.new)} />
          <Stat label={t(k("deleted"))} value={n.format(o.owners.deleted)} />
          <Stat label={t(k("published"))} value={n.format(o.owners.published)} testId="dash-published" />
          <Stat label={t(k("active"))} value={n.format(o.owners.active)} />
          <Stat label={t(k("newPublished"))} value={n.format(o.owners.new_published)} />
          <Stat label={t(k("draft"))} value={n.format(o.owners.draft)} />
          <Stat label={t(k("suspended"))} value={n.format(o.owners.suspended)} />
        </dl>
      </section>

      <section className="ed-card flex flex-col gap-3" aria-labelledby="dash-guests">
        <h2 id="dash-guests" className="font-semibold">
          {t(k("guests"))}
        </h2>
        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4" data-testid="dash-guests">
          <Stat label={t(k("accounts"))} value={n.format(o.guests.accounts)} />
          <Stat label={t(k("newGuests"))} value={n.format(o.guests.new)} />
          <Stat label={t(k("installs"))} value={n.format(o.guests.installs)} />
          <Stat label={t(k("saved"))} value={n.format(o.guests.saved)} />
        </dl>
      </section>

      <section className="ed-card flex flex-col gap-3" aria-labelledby="dash-usage">
        <h2 id="dash-usage" className="font-semibold">
          {t(k("usage"))}
        </h2>
        <dl className="grid grid-cols-2 gap-3">
          <Stat label={t(k("scans"))} value={n.format(o.usage.scans)} testId="dash-scans" />
          <Stat label={t(k("taps"))} value={n.format(o.usage.taps)} testId="dash-taps" />
        </dl>
        {o.usage.weeks.length === 0 ? (
          <p className="text-sm text-muted">{t(k("noUsage"))}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm" data-testid="dash-weeks">
              <thead>
                <tr className="text-left text-muted">
                  <th className="py-1 pr-3 font-medium">{t(k("weekCol"))}</th>
                  <th className="py-1 pr-3 text-right font-medium">{t(k("scans"))}</th>
                  <th className="py-1 pr-3 text-right font-medium">{t(k("taps"))}</th>
                  <th className="w-1/3 py-1" aria-hidden="true" />
                </tr>
              </thead>
              <tbody>
                {o.usage.weeks.map((w) => (
                  <tr key={w.week} className="border-t border-line">
                    <td className="py-1 pr-3 tabular-nums">{day(w.week, locale)}</td>
                    <td className="py-1 pr-3 text-right tabular-nums">{n.format(w.scans)}</td>
                    <td className="py-1 pr-3 text-right tabular-nums">{n.format(w.taps)}</td>
                    <td className="py-1" aria-hidden="true">
                      <div className="flex h-2 overflow-hidden rounded-full bg-black/5 dark:bg-white/10">
                        <div className="h-2 bg-[#00706b]" style={{ width: `${(w.scans / maxWeek) * 100}%` }} />
                        <div className="h-2 bg-[#7fd1ca]" style={{ width: `${(w.taps / maxWeek) * 100}%` }} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="ed-card grid gap-6 sm:grid-cols-2" aria-labelledby="dash-sources">
        <h2 id="dash-sources" className="font-semibold sm:col-span-2">
          {t(k("sources"))}
        </h2>
        <div className="flex min-w-0 flex-col gap-2">
          <h3 className="text-sm font-semibold text-muted">{t(k("bySignup"))}</h3>
          <Bars rows={o.sources.signup} label={signupLabel} testId="dash-signup" />
        </div>
        <div className="flex min-w-0 flex-col gap-2">
          <h3 className="text-sm font-semibold text-muted">{t(k("byOrigin"))}</h3>
          <Bars rows={o.sources.came_from} label={originLabel} testId="dash-origin" />
        </div>
      </section>
    </div>
  );
}
