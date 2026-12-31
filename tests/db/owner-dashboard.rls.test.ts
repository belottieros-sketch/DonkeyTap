import { randomBytes } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminClient, createOrganization, createTestUser, deleteTestUser, promoteToAdmin, type TestUser } from "./helpers";

// Panoramica del proprietario (docs/PIANO-PANORAMICA.md): numeri, clienti,
// abbonamenti, fatture e costi solo per l'admin con il doppio fattore; le fatture
// emesse non cambiano e non si cancellano, il numero lo dà il database.
describe("RLS panoramica del proprietario", () => {
  let admin: TestUser;
  let admin1: TestUser;
  let owner: TestUser;
  let org = "";
  const tag = randomBytes(4).toString("hex");

  beforeAll(async () => {
    admin = await createTestUser("dash-admin");
    admin1 = await createTestUser("dash-admin-aal1");
    owner = await createTestUser("dash-owner");
    await promoteToAdmin(admin);
    await promoteToAdmin(admin1, false);
    org = await createOrganization(owner, `Cliente ${tag}`);
    await admin.client.from("billing_issuer").update({ name: "DonkeyLab Prova", tax_id: "X1234567Z", invoice_series: "TST" }).eq("id", true);
  });

  afterAll(async () => {
    const db = adminClient();
    await db.from("costs").delete().like("name", `%${tag}%`);
    if (org) await db.from("organizations").delete().eq("id", org);
    await Promise.all([admin, admin1, owner].map(deleteTestUser));
  });

  it("titolare e admin senza doppio fattore non leggono né scrivono nulla", async () => {
    for (const u of [owner, admin1]) {
      for (const table of ["billing_issuer", "billing_profiles", "subscriptions", "invoices", "costs", "org_deletions"]) {
        expect((await u.client.from(table).select("*")).data ?? []).toEqual([]);
      }
      expect((await u.client.rpc("admin_overview", { p_from: null, p_to: null })).error).not.toBeNull();
      expect((await u.client.rpc("admin_list_customers", { p_filter: "all", p_search: "" })).error).not.toBeNull();
      expect((await u.client.rpc("admin_get_customer", { p_org: org })).error).not.toBeNull();
      expect((await u.client.from("costs").insert({ name: `x ${tag}`, amount_cents: 100, frequency: "monthly" })).error).not.toBeNull();
      expect(
        (await u.client.rpc("admin_issue_invoice", {
          p_org: org, p_issued_on: "2026-12-31", p_lines: [{ description: "Pro", quantity: 1, unit_cents: 1000 }],
          p_tax_name: "IGIC", p_tax_rate: 7, p_currency: "EUR",
        })).error,
      ).not.toBeNull();
    }
  });

  it("l'admin segna abbonamento e costi e li ritrova nella Panoramica e tra i clienti", async () => {
    expect((await admin.client.from("subscriptions").insert({ organization_id: org, plan_key: "pro", period: "yearly", amount_cents: 12000, currency: "CHF" })).error).toBeNull();
    expect((await admin.client.from("costs").insert({ name: `Hosting ${tag}`, category: "hosting", amount_cents: 1200, currency: "CHF", frequency: "yearly", starts_on: "2020-01-01" })).error).toBeNull();
    const paying = await admin.client.rpc("admin_list_customers", { p_filter: "paying", p_search: tag });
    expect(paying.error).toBeNull();
    expect(paying.data).toHaveLength(1);
    expect(paying.data[0]).toMatchObject({ id: org, plan_key: "pro", sub_currency: "CHF", owner_email: owner.email, pages: 0 });
    expect((await admin.client.rpc("admin_list_customers", { p_filter: "free", p_search: tag })).data).toEqual([]);

    const today = new Date().toISOString().slice(0, 10);
    const over = await admin.client.rpc("admin_overview", { p_from: today, p_to: today });
    expect(over.error).toBeNull();
    const chf = over.data.economy.find((e: { currency: string }) => e.currency === "CHF");
    expect(chf.mrr).toBeGreaterThanOrEqual(1000);
    expect(chf.costs).toBeGreaterThanOrEqual(3);
    const log = (await adminClient().from("audit_log").select("action").eq("actor_id", admin.id)).data?.map((r) => r.action);
    expect(log).toEqual(expect.arrayContaining(["subscriptions.insert", "costs.insert", "billing_issuer.update"]));
  });

  it("le fatture hanno numeri progressivi, non si modificano e si annullano con una rettificativa", async () => {
    await admin.client.from("billing_profiles").insert({ organization_id: org, legal_name: `Cliente ${tag} SL`, tax_id: "B12345678" });
    const lines = [{ description: "Piano Pro, un anno", quantity: 1, unit_cents: 12000 }];
    const issue = () =>
      admin.client.rpc("admin_issue_invoice", {
        p_org: org, p_issued_on: new Date().toISOString().slice(0, 10), p_lines: lines,
        p_tax_name: "IGIC", p_tax_rate: 7, p_currency: "EUR",
      });
    const a = await issue();
    const b = await issue();
    expect(a.error).toBeNull();
    const rows = (await admin.client.from("invoices").select("id, number, code, total_cents, tax_cents, customer").in("id", [a.data, b.data]).order("number")).data!;
    expect(rows[1].number).toBe(rows[0].number + 1);
    expect(rows[0]).toMatchObject({ total_cents: 12840, tax_cents: 840 });
    expect(rows[0].customer.name).toBe(`Cliente ${tag} SL`);
    expect(rows[0].code).toMatch(/^TST-\d{4}-\d{4}$/);

    // Righe non valide e date prima dell'ultima fattura: rifiutate.
    expect((await admin.client.rpc("admin_issue_invoice", { p_org: org, p_issued_on: "2026-12-31", p_lines: [], p_tax_name: "IGIC", p_tax_rate: 7, p_currency: "EUR" })).error).not.toBeNull();
    expect((await admin.client.rpc("admin_issue_invoice", { p_org: org, p_issued_on: "2026-01-01", p_lines: lines, p_tax_name: "IGIC", p_tax_rate: 7, p_currency: "EUR" })).error?.code).toBe("DT011");

    // Nemmeno il servizio può cambiarla o cancellarla.
    const db = adminClient();
    expect((await db.from("invoices").update({ total_cents: 1 }).eq("id", a.data)).error?.code).toBe("DT010");
    expect((await db.from("invoices").delete().eq("id", a.data)).error?.code).toBe("DT010");

    expect((await admin.client.rpc("admin_set_invoice_paid", { p_id: a.data, p_paid_on: new Date().toISOString().slice(0, 10) })).error).toBeNull();
    const credit = await admin.client.rpc("admin_cancel_invoice", { p_id: b.data, p_reason: "Errore nell'importo" });
    expect(credit.error).toBeNull();
    const cr = (await admin.client.from("invoices").select("kind, series, total_cents, corrects").eq("id", credit.data).single()).data;
    expect(cr).toEqual({ kind: "credit", series: "TSTR", total_cents: -12840, corrects: b.data });
    expect((await admin.client.from("invoices").select("status").eq("id", b.data).single()).data?.status).toBe("cancelled");
    expect((await admin.client.rpc("admin_cancel_invoice", { p_id: b.data, p_reason: "di nuovo" })).error?.code).toBe("DT010");
  });

  it("cancellata l'organizzazione, le fatture restano e il contatore sale", async () => {
    const before = (await adminClient().from("org_deletions").select("count").eq("day", new Date().toISOString().slice(0, 10)).maybeSingle()).data?.count ?? 0;
    const ids = (await adminClient().from("invoices").select("id").eq("organization_id", org)).data!.map((r) => r.id);
    expect(ids.length).toBeGreaterThan(0);
    expect((await adminClient().from("organizations").delete().eq("id", org)).error).toBeNull();
    const left = (await adminClient().from("invoices").select("organization_id").in("id", ids)).data!;
    expect(left).toHaveLength(ids.length);
    expect(left.every((r) => r.organization_id === null)).toBe(true);
    const after = (await adminClient().from("org_deletions").select("count").eq("day", new Date().toISOString().slice(0, 10)).single()).data?.count;
    expect(after).toBe(before + 1);
    org = "";
  });
});
