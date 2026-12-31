/* Provvigioni degli agenti (docs/PIANO-TERRITORI.md): righe e totali. */

export type CommissionRow = {
  id: string;
  created_at: string;
  status: "due" | "paid" | "void";
  paid_on: string | null;
  role: "referral" | "territory";
  percent: number;
  share: number;
  base_cents: number;
  amount_cents: number;
  currency: string;
  partner_id: string | null;
  partner_code: string | null;
  partner_email: string | null;
  invoice_code: string;
  organization_name: string | null;
  territory_name: string | null;
};

export type CommissionTotal = { partnerId: string; email: string; code: string; currency: string; due: number; paid: number };

/** Totali da pagare e pagati per agente e valuta (le righe annullate non contano). */
export function commissionTotals(rows: CommissionRow[]): CommissionTotal[] {
  const map = new Map<string, CommissionTotal>();
  for (const r of rows) {
    if (!r.partner_id || r.status === "void") continue;
    const key = `${r.partner_id}|${r.currency}`;
    const cur = map.get(key) ?? { partnerId: r.partner_id, email: r.partner_email ?? "", code: r.partner_code ?? "", currency: r.currency, due: 0, paid: 0 };
    if (r.status === "due") cur.due += r.amount_cents;
    else cur.paid += r.amount_cents;
    map.set(key, cur);
  }
  return [...map.values()].sort((a, b) => b.due - a.due || a.email.localeCompare(b.email));
}

const cell = (v: string | number | null) => {
  const s = v === null ? "" : String(v);
  // Niente formule nei fogli di calcolo (=, +, -, @ all'inizio).
  const safe = /^[=+\-@]/.test(s) && !/^-?\d/.test(s) ? `'${s}` : s;
  return /[";\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
};

/** CSV per il commercialista (separatore ;, importi con il punto). */
export function commissionsCsv(rows: CommissionRow[]): string {
  const head = ["data", "agente", "codice", "tipo", "zona", "cliente", "fattura", "imponibile", "parte", "percentuale", "importo", "valuta", "stato", "pagata_il"];
  const lines = rows.map((r) =>
    [
      r.created_at.slice(0, 10),
      r.partner_email,
      r.partner_code,
      r.role,
      r.territory_name,
      r.organization_name,
      r.invoice_code,
      (r.base_cents / 100).toFixed(2),
      Number(r.share).toFixed(4),
      Number(r.percent).toFixed(2),
      (r.amount_cents / 100).toFixed(2),
      r.currency,
      r.status,
      r.paid_on,
    ]
      .map(cell)
      .join(";"),
  );
  return [head.join(";"), ...lines].join("\n") + "\n";
}
