/*
 * Statistiche per il titolare (T6, R5): lettura del risultato di
 * get_profile_stats / get_organization_stats e geometria del grafico.
 * Solo contatori aggregati, mai dati di chi guarda.
 */

export const STAT_KINDS = ["scan", "panel", "call", "whatsapp", "email", "map", "link", "save", "share", "save_account"] as const;
export type StatKind = (typeof STAT_KINDS)[number];
export const STAT_PERIODS = [7, 30, 90] as const;

export type StatsDay = { day: string; scan: number; taps: number };
export type TopTile = { tile: string; count: number; type: string | null; label: Record<string, string> | null };
export type StatsPage = { id: string; slug: string; name: Record<string, string>; status: string; defaultLanguage: string; scan: number; taps: number };

export type Stats = {
  days: number;
  from: string;
  to: string;
  totals: Record<StatKind, number>;
  series: StatsDay[];
  topTiles: TopTile[];
  savedNow: number;
  pages: StatsPage[];
};

const num = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? value : Number(value) || 0);
const rec = (value: unknown) => (value && typeof value === "object" ? (value as Record<string, unknown>) : {});

/** Periodo scelto (?giorni=…), uno dei tre ammessi; 30 di partenza. */
export function pickPeriod(value: unknown): number {
  const n = Number(Array.isArray(value) ? value[0] : value);
  return (STAT_PERIODS as readonly number[]).includes(n) ? n : 30;
}

export function parseStats(raw: unknown): Stats {
  const data = rec(raw);
  const totals = rec(data.totals);
  return {
    days: num(data.days),
    from: String(data.from ?? ""),
    to: String(data.to ?? ""),
    totals: Object.fromEntries(STAT_KINDS.map((k) => [k, num(totals[k])])) as Record<StatKind, number>,
    series: (Array.isArray(data.series) ? data.series : []).map((d) => {
      const r = rec(d);
      return { day: String(r.day ?? ""), scan: num(r.scan), taps: num(r.taps) };
    }),
    topTiles: (Array.isArray(data.top_tiles) ? data.top_tiles : []).map((t) => {
      const r = rec(t);
      return {
        tile: String(r.tile ?? ""),
        count: num(r.count),
        type: typeof r.type === "string" ? r.type : null,
        label: r.label && typeof r.label === "object" ? (r.label as Record<string, string>) : null,
      };
    }),
    savedNow: num(data.saved_now),
    pages: (Array.isArray(data.profiles) ? data.profiles : []).map((p) => {
      const r = rec(p);
      return {
        id: String(r.id ?? ""),
        slug: String(r.slug ?? ""),
        name: rec(r.name) as Record<string, string>,
        status: String(r.status ?? ""),
        defaultLanguage: String(r.default_language ?? "es"),
        scan: num(r.scan),
        taps: num(r.taps),
      };
    }),
  };
}

/** Tocchi totali: tutto tranne le scansioni e i salvataggi in rubrica. */
export function totalTaps(stats: Stats): number {
  return STAT_KINDS.filter((k) => k !== "scan" && k !== "save_account").reduce((sum, k) => sum + stats.totals[k], 0);
}

/**
 * Linee del grafico in un riquadro width × height: punti per scansioni e
 * tocchi, con un massimo "tondo" per l'asse.
 */
export function chartGeometry(series: StatsDay[], width: number, height: number) {
  const peak = Math.max(0, ...series.map((d) => Math.max(d.scan, d.taps)));
  const max = niceMax(peak);
  const step = series.length > 1 ? width / (series.length - 1) : 0;
  const y = (value: number) => Math.round((height - (value / max) * height) * 10) / 10;
  const points = (key: "scan" | "taps") =>
    series.map((d, i) => `${Math.round((series.length > 1 ? i * step : width / 2) * 10) / 10},${y(d[key])}`).join(" ");
  return { max, scan: points("scan"), taps: points("taps") };
}

/** 1, 2, 5, 10, 20, 50… il primo valore che contiene il picco (almeno 1). */
export function niceMax(peak: number): number {
  if (peak <= 1) return 1;
  const power = 10 ** Math.floor(Math.log10(peak));
  for (const factor of [1, 2, 5, 10]) if (factor * power >= peak) return factor * power;
  return 10 * power;
}
