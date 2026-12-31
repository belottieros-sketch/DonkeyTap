import { describe, expect, it } from "vitest";

import { commissionsCsv, commissionTotals, type CommissionRow } from "@/lib/commissions";
import { territoryGroups, territoryPath, type Territory } from "@/lib/territories";

/* Agenti territoriali (docs/PIANO-TERRITORI.md): totali, CSV e scelta della zona. */

const row = (o: Partial<CommissionRow>): CommissionRow => ({
  id: "1", created_at: "2026-12-31T10:00:00Z", status: "due", paid_on: null, role: "territory", percent: 5, share: 0.666667,
  base_cents: 10000, amount_cents: 333, currency: "EUR", partner_id: "a", partner_code: "AAAA2222", partner_email: "a@x.test",
  invoice_code: "DT-2026-0001", organization_name: "Case", territory_name: "Santa Cruz de Tenerife", ...o,
});

describe("provvigioni", () => {
  it("somma da pagare e pagate per agente e valuta, senza le annullate", () => {
    const totals = commissionTotals([
      row({}),
      row({ id: "2", status: "paid", paid_on: "2026-12-31", amount_cents: 200 }),
      row({ id: "3", status: "void", amount_cents: 999 }),
      row({ id: "4", amount_cents: -100 }),
      row({ id: "5", partner_id: "b", partner_email: "b@x.test", currency: "CHF", amount_cents: 50 }),
    ]);
    expect(totals).toEqual([
      { partnerId: "a", email: "a@x.test", code: "AAAA2222", currency: "EUR", due: 233, paid: 200 },
      { partnerId: "b", email: "b@x.test", code: "AAAA2222", currency: "CHF", due: 50, paid: 0 },
    ]);
  });

  it("CSV con ; e senza formule", () => {
    const csv = commissionsCsv([row({ organization_name: "=HYPERLINK(1)", amount_cents: -333 })]);
    const [head, line] = csv.trim().split("\n");
    expect(head.split(";")).toHaveLength(14);
    expect(line).toContain("'=HYPERLINK(1)");
    expect(line).toContain(";-3.33;");
  });

  it("zone: regioni con le loro province, il paese dell'organizzazione per primo", () => {
    const t = (id: string, level: Territory["level"], parent: string | null, name: string, country = "ES"): Territory =>
      ({ id, country, code: id, level, parent_id: parent, name, names: {} });
    const all = [
      t("ES", "country", null, "España"), t("CN", "region", "ES", "Canarias"), t("TF", "province", "CN", "Santa Cruz de Tenerife"),
      t("GC", "province", "CN", "Las Palmas"), t("CE", "region", "ES", "Ceuta"),
      t("CH", "country", null, "Schweiz", "CH"), t("ZH", "region", "CH", "Zürich", "CH"),
    ];
    const groups = territoryGroups(all, "it", "CH");
    expect(groups[0].label).toBe("Schweiz · Zürich");
    const canarie = groups.find((g) => g.label === "España · Canarias")!;
    expect(canarie.options.map((o) => o.label)).toEqual(["Canarias (España)", "Las Palmas", "Santa Cruz de Tenerife"]);
    expect(groups.find((g) => g.label === "España · Ceuta")!.options).toEqual([{ id: "CE", label: "Ceuta" }]);
    expect(territoryPath(all, "TF", "it")).toBe("Santa Cruz de Tenerife · Canarias · España");
  });
});
