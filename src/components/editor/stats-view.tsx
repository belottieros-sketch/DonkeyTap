import Link from "next/link";
import { ShieldCheck } from "lucide-react";

import { textIn } from "@/lib/editor/context";
import type { Translator } from "@/lib/i18n/translator";
import { chartGeometry, STAT_KINDS, STAT_PERIODS, totalTaps, type Stats } from "@/lib/stats";

/*
 * Statistiche (T6, R5): periodo, numeri per tipo, grafico giorno per giorno
 * (SVG disegnato sul server, nessuna libreria) con la tabella equivalente, e
 * icone più toccate. Comune alla pagina singola e al totale delle sedi.
 */

const W = 320;
const H = 120;

export function StatsView({ stats, t, locale, lang, basePath }: { stats: Stats; t: Translator; locale: string; lang: string; basePath: string }) {
  const taps = totalTaps(stats);
  const dateFmt = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" });
  const date = (day: string) => (day ? dateFmt.format(new Date(`${day}T00:00:00Z`)) : "");
  const nf = new Intl.NumberFormat(locale);
  const geometry = chartGeometry(stats.series, W, H);
  const empty = stats.totals.scan === 0 && taps === 0 && stats.totals.save_account === 0;
  const topMax = Math.max(1, ...stats.topTiles.map((tile) => tile.count));
  const summary = t("editor.stats.chartSummary", {
    scan: nf.format(stats.totals.scan),
    taps: nf.format(taps),
    from: date(stats.from),
    to: date(stats.to),
  });

  return (
    <>
      <nav aria-label={t("editor.stats.period")} className="flex gap-2" data-testid="stats-period">
        {STAT_PERIODS.map((days) => (
          <Link
            key={days}
            href={`${basePath}?giorni=${days}`}
            className="ed-button flex-1"
            data-variant={days === stats.days ? undefined : "soft"}
            aria-current={days === stats.days ? "page" : undefined}
            data-testid={`stats-days-${days}`}
          >
            {t("editor.stats.days", { days })}
          </Link>
        ))}
      </nav>

      {empty ? (
        <p className="ed-message" role="status" data-testid="stats-empty">
          {t("editor.stats.empty")}
        </p>
      ) : null}

      <section className="ed-card" aria-label={t("editor.stats.title")}>
        <dl className="grid grid-cols-2 gap-3" data-testid="stats-totals">
          {STAT_KINDS.map((kind) => (
            <div key={kind} className="min-w-0 rounded-xl bg-surface p-3" data-kind={kind}>
              <dt className="text-sm text-muted">{t(`editor.stats.kind.${kind}`)}</dt>
              <dd className="text-2xl font-bold tabular-nums" data-testid={`stat-${kind}`}>
                {nf.format(stats.totals[kind])}
              </dd>
            </div>
          ))}
          <div className="min-w-0 rounded-xl bg-surface p-3">
            <dt className="text-sm text-muted">{t("editor.stats.savedNow")}</dt>
            <dd className="text-2xl font-bold tabular-nums" data-testid="stat-saved-now">
              {nf.format(stats.savedNow)}
            </dd>
          </div>
        </dl>
      </section>

      <section className="ed-card" aria-labelledby="stats-chart-title">
        <h2 id="stats-chart-title" className="font-semibold">
          {t("editor.stats.chartTitle")}
        </h2>
        <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          <span className="flex items-center gap-2">
            <span aria-hidden="true" className="inline-block h-1 w-5 rounded-full bg-foreground" />
            {t("editor.stats.taps")}
          </span>
          <span className="flex items-center gap-2">
            <span aria-hidden="true" className="inline-block h-1 w-5 rounded-full border-t-2 border-dashed border-muted" />
            {t("editor.stats.scan")}
          </span>
        </p>
        <figure className="flex flex-col gap-1">
          <div className="flex items-stretch gap-2">
            <div className="flex flex-col justify-between text-xs text-muted tabular-nums" aria-hidden="true">
              <span>{nf.format(geometry.max)}</span>
              <span>0</span>
            </div>
            <svg
              viewBox={`-2 -2 ${W + 4} ${H + 4}`}
              preserveAspectRatio="none"
              className="h-32 w-full min-w-0 overflow-visible"
              role="img"
              aria-label={summary}
              data-testid="stats-chart"
            >
              <line x1="0" y1={H} x2={W} y2={H} className="stroke-line" strokeWidth="1" vectorEffect="non-scaling-stroke" />
              <polyline
                points={geometry.scan}
                fill="none"
                className="stroke-muted"
                strokeWidth="2"
                strokeDasharray="4 3"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
              <polyline
                points={geometry.taps}
                fill="none"
                className="stroke-foreground"
                strokeWidth="2.5"
                strokeLinejoin="round"
                vectorEffect="non-scaling-stroke"
              />
            </svg>
          </div>
          <figcaption className="flex justify-between pl-6 text-xs text-muted">
            <span>{date(stats.from)}</span>
            <span>{date(stats.to)}</span>
          </figcaption>
        </figure>
        <details>
          <summary className="min-h-11 cursor-pointer content-center text-sm font-semibold">{t("editor.stats.table")}</summary>
          <div className="max-h-80 overflow-auto">
            <table className="w-full text-sm tabular-nums" data-testid="stats-table">
              <thead>
                <tr className="text-left text-muted">
                  <th scope="col" className="py-1 font-medium">{t("editor.stats.day")}</th>
                  <th scope="col" className="py-1 text-right font-medium">{t("editor.stats.scan")}</th>
                  <th scope="col" className="py-1 text-right font-medium">{t("editor.stats.taps")}</th>
                </tr>
              </thead>
              <tbody>
                {[...stats.series].reverse().map((d) => (
                  <tr key={d.day} className="border-t border-line">
                    <th scope="row" className="py-1 text-left font-normal">{date(d.day)}</th>
                    <td className="py-1 text-right">{nf.format(d.scan)}</td>
                    <td className="py-1 text-right">{nf.format(d.taps)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </section>

      <section className="ed-card" aria-labelledby="stats-top-title">
        <h2 id="stats-top-title" className="font-semibold">
          {t("editor.stats.top")}
        </h2>
        {stats.topTiles.length === 0 ? (
          <p className="text-sm text-muted">{t("editor.stats.topEmpty")}</p>
        ) : (
          <ol className="flex flex-col gap-3" data-testid="stats-top">
            {stats.topTiles.map((tile) => (
              <li key={tile.tile} className="flex flex-col gap-1">
                <span className="flex justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-medium">
                    {tile.label ? textIn(tile.label, lang) : t("editor.stats.removedTile")}
                  </span>
                  <span className="shrink-0 tabular-nums">{nf.format(tile.count)}</span>
                </span>
                <span aria-hidden="true" className="h-2 rounded-full bg-surface">
                  <span className="block h-2 rounded-full bg-foreground" style={{ width: `${Math.max(4, (tile.count / topMax) * 100)}%` }} />
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      <p className="flex gap-2 text-sm text-muted">
        <ShieldCheck aria-hidden="true" className="size-4 shrink-0 translate-y-0.5" />
        {t("editor.stats.privacy")}
      </p>
    </>
  );
}
