/*
 * Panoramica del proprietario (docs/PIANO-PANORAMICA.md): lettura dei numeri,
 * importi e righe delle fatture. Gli stessi controlli stanno nel database
 * (is_valid_invoice_lines, admin_issue_invoice): qui servono per i messaggi e
 * per l'anteprima dei totali.
 */

export const DASH_PERIODS = ["month", "30", "year", "all"] as const;
export type DashPeriod = (typeof DASH_PERIODS)[number];

export const CUSTOMER_FILTERS = ["all", "paying", "free", "inactive"] as const;
export type CustomerFilter = (typeof CUSTOMER_FILTERS)[number];

export const COST_CATEGORIES = ["hosting", "email", "legal", "marketing", "commissions", "other"] as const;
export const COST_FREQUENCIES = ["one_off", "monthly", "yearly"] as const;

export function pickDashPeriod(value: unknown): DashPeriod {
  return DASH_PERIODS.find((p) => p === value) ?? "month";
}

export function pickCustomerFilter(value: unknown): CustomerFilter {
  return CUSTOMER_FILTERS.find((f) => f === value) ?? "all";
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Date (UTC, come il database) del periodo scelto, estremi compresi. */
export function periodRange(period: DashPeriod, today = new Date()): { from: string; to: string } {
  const to = iso(today);
  const y = today.getUTCFullYear();
  if (period === "month") return { from: iso(new Date(Date.UTC(y, today.getUTCMonth(), 1))), to };
  if (period === "year") return { from: `${y}-01-01`, to };
  if (period === "all") return { from: "2020-01-01", to };
  return { from: iso(new Date(today.getTime() - 29 * 86_400_000)), to };
}

export type Economy = {
  currency: string;
  invoiced: number;
  tax: number;
  total: number;
  collected: number;
  unpaid: number;
  costs: number;
  /** Provvigioni maturate nel periodo (docs/PIANO-TERRITORI.md) e ancora da pagare in tutto. */
  commissions: number;
  commissions_due: number;
  mrr: number;
};

export type Overview = {
  from: string;
  to: string;
  economy: Economy[];
  paying: number;
  owners: Record<"organizations" | "new" | "deleted" | "published" | "draft" | "suspended" | "active" | "new_published", number>;
  guests: Record<"accounts" | "new" | "installs" | "saved", number>;
  usage: { scans: number; taps: number; weeks: { week: string; scans: number; taps: number }[] };
  sources: { signup: { key: string; count: number }[]; came_from: { key: string; count: number }[] };
};

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : Number(v) || 0);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const arr = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const counts = <K extends string>(v: unknown, keys: readonly K[]) =>
  Object.fromEntries(keys.map((k) => [k, num(obj(v)[k])])) as Record<K, number>;
const keyed = (v: unknown) => arr(v).map((r) => ({ key: String(obj(r).key ?? ""), count: num(obj(r).count) }));

export function parseOverview(raw: unknown): Overview {
  const o = obj(raw);
  const usage = obj(o.usage);
  const sources = obj(o.sources);
  return {
    from: String(o.from ?? ""),
    to: String(o.to ?? ""),
    economy: arr(o.economy).map((e) => {
      const r = obj(e);
      return {
        currency: String(r.currency ?? "EUR"),
        invoiced: num(r.invoiced),
        tax: num(r.tax),
        total: num(r.total),
        collected: num(r.collected),
        unpaid: num(r.unpaid),
        costs: num(r.costs),
        commissions: num(r.commissions),
        commissions_due: num(r.commissions_due),
        mrr: num(r.mrr),
      };
    }),
    paying: num(o.paying),
    owners: counts(o.owners, ["organizations", "new", "deleted", "published", "draft", "suspended", "active", "new_published"] as const),
    guests: counts(o.guests, ["accounts", "new", "installs", "saved"] as const),
    usage: {
      scans: num(usage.scans),
      taps: num(usage.taps),
      weeks: arr(usage.weeks).map((w) => ({ week: String(obj(w).week ?? ""), scans: num(obj(w).scans), taps: num(obj(w).taps) })),
    },
    sources: { signup: keyed(sources.signup), came_from: keyed(sources.came_from) },
  };
}

/** Importo in centesimi → testo nella lingua dell'editor (es. «128,40 €»). */
export function money(cents: number, currency: string, locale: string): string {
  try {
    return new Intl.NumberFormat(locale, { style: "currency", currency }).format(cents / 100);
  } catch {
    return `${(cents / 100).toFixed(2)} ${currency}`;
  }
}

/** «12,50» o «12.50» → 1250; null se non è un importo valido (fino a 1.000.000, negativo solo se ammesso). */
export function parseCents(value: string, allowNegative = false): number | null {
  const clean = value.trim().replace(/\s/g, "").replace(",", ".");
  if (!/^-?\d{1,7}(\.\d{1,2})?$/.test(clean)) return null;
  const cents = Math.round(Number(clean) * 100);
  if (!allowNegative && cents < 0) return null;
  return Math.abs(cents) <= 100_000_000 ? cents : null;
}

export type InvoiceLine = { description: string; quantity: number; unit_cents: number };

/** Righe dal modulo: campi d{n}, q{n}, p{n}; le righe vuote si saltano. Null se una riga è sbagliata. */
export function linesFromForm(form: FormData, max = 20): InvoiceLine[] | null {
  const lines: InvoiceLine[] = [];
  for (let i = 0; i < max; i++) {
    const description = String(form.get(`d${i}`) ?? "").trim();
    const q = String(form.get(`q${i}`) ?? "").trim();
    const p = String(form.get(`p${i}`) ?? "").trim();
    if (!description && !p) continue;
    const quantity = Number((q || "1").replace(",", "."));
    const unit = parseCents(p, true);
    if (description.length < 1 || description.length > 200 || !(quantity > 0 && quantity <= 10000) || unit === null) return null;
    lines.push({ description, quantity: Math.round(quantity * 100) / 100, unit_cents: unit });
  }
  return lines.length > 0 ? lines : null;
}

/** Stessi arrotondamenti di insert_invoice: riga = quantità × prezzo, imposta sull'imponibile. */
export function invoiceTotals(lines: InvoiceLine[], taxRate: number) {
  const subtotal = lines.reduce((sum, l) => sum + Math.round(l.quantity * l.unit_cents), 0);
  const tax = Math.round((subtotal * taxRate) / 100);
  return { subtotal, tax, total: subtotal + tax };
}

export type Party = { name: string; tax_id: string; address: string; postal_code: string; city: string; country: string; email: string; footer?: string };

export type Invoice = {
  id: string;
  kind: "invoice" | "credit";
  code: string;
  issued_on: string;
  organization_id: string | null;
  customer: Party;
  issuer: Party;
  lines: InvoiceLine[];
  tax_name: string;
  tax_rate: number;
  subtotal_cents: number;
  tax_cents: number;
  total_cents: number;
  currency: string;
  status: "issued" | "paid" | "cancelled";
  paid_on: string | null;
  corrects: string | null;
  note: string;
};

export const INVOICE_COLUMNS =
  "id, kind, code, issued_on, organization_id, customer, issuer, lines, tax_name, tax_rate, subtotal_cents, tax_cents, total_cents, currency, status, paid_on, corrects, note";
