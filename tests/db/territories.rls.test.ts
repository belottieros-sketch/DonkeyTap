import { randomBytes } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminClient, createOrganization, createTestUser, deleteTestUser, promoteToAdmin, type TestUser } from "./helpers";

// Agenti territoriali e provvigioni (docs/PIANO-TERRITORI.md): un agente per
// zona, quote per provincia, regione e paese, divise per pagine; chi porta il
// cliente prende la sua parte; dove non c'è agente non si calcola nulla.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const code = () => Array.from(randomBytes(8), (b) => ALPHABET[b % 32]).join("");

describe("RLS agenti territoriali e provvigioni", () => {
  const tag = randomBytes(4).toString("hex");
  let admin: TestUser;
  let owner: TestUser;
  let prov: TestUser;
  let reg: TestUser;
  let land: TestUser;
  let ref: TestUser;
  const partner: Record<string, string> = {};
  const zone: Record<string, string> = {};
  let org = "";
  let invoice = "";

  beforeAll(async () => {
    const db = adminClient();
    [admin, owner, prov, reg, land, ref] = await Promise.all(
      ["terr-admin", "terr-owner", "terr-prov", "terr-reg", "terr-land", "terr-ref"].map(createTestUser),
    );
    await promoteToAdmin(admin);
    for (const [key, u, kind] of [["prov", prov, "agent"], ["reg", reg, "agent"], ["land", land, "agent"], ["ref", ref, "referrer"]] as const) {
      const { data, error } = await db.from("partners").insert({ user_id: u.id, kind, code: code() }).select("id").single();
      if (error) throw error;
      partner[key] = data.id;
    }
    const { data: zones } = await db.from("territories").select("id, code").in("code", ["ES", "ES-CN", "ES-TF", "ES-GC"]);
    for (const z of zones ?? []) zone[z.code] = z.id;

    org = await createOrganization(owner, `Case ${tag}`);
    await db.from("referrals").insert({ organization_id: org, partner_id: partner.ref, partner_kind: "referrer", source: "link" });
    for (const [i, territory] of ["ES-TF", "ES-TF", "ES-GC"].entries()) {
      const res = await owner.client.rpc("create_profile", { p_org: org, p_template: "rental", p_name: `Casa ${i}`, p_slug: `terr-${tag}-${i}`, p_language: "es" });
      if (res.error) throw res.error;
      await db.from("profiles").update({ status: "published", territory_id: zone[territory] }).eq("id", res.data);
    }
    await admin.client.from("billing_issuer").update({ name: "DonkeyLab Prova", tax_id: "X1234567Z", invoice_series: "TER" }).eq("id", true);
  });

  afterAll(async () => {
    const db = adminClient();
    await db.from("territory_agents").delete().in("partner_id", Object.values(partner));
    if (org) await db.from("organizations").delete().eq("id", org);
    await Promise.all([admin, owner, prov, reg, land, ref].map(deleteTestUser));
  });

  it("le zone ci sono, una pagina non sta in un paese intero, solo l'admin assegna gli agenti", async () => {
    expect(Object.keys(zone)).toHaveLength(4);
    const { data: profile } = await owner.client.from("profiles").select("id").eq("organization_id", org).limit(1).single();
    const bad = await owner.client.from("profiles").update({ territory_id: zone.ES }).eq("id", profile!.id);
    expect(bad.error?.code).toBe("DT021");
    for (const u of [owner, prov]) {
      expect((await u.client.rpc("admin_set_territory_agent", { p_territory: zone["ES-TF"], p_partner: partner.prov, p_percent: 5, p_starts_on: null })).error).not.toBeNull();
      expect((await u.client.rpc("admin_list_commissions", { p_status: "", p_partner: null })).error).not.toBeNull();
      expect((await u.client.from("territories").insert({ country: "ES", code: "ES-XX", level: "region", name: "X" })).error).not.toBeNull();
    }
  });

  it("un solo agente per zona: assegnarne un altro chiude quello di prima", async () => {
    const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
    expect((await admin.client.rpc("admin_set_territory_agent", { p_territory: zone["ES-TF"], p_partner: partner.reg, p_percent: 9, p_starts_on: "2026-01-01" })).error).toBeNull();
    expect((await admin.client.rpc("admin_set_territory_agent", { p_territory: zone["ES-TF"], p_partner: partner.prov, p_percent: 5, p_starts_on: yesterday })).error).toBeNull();
    const overlap = await adminClient().from("territory_agents").insert({ territory_id: zone["ES-TF"], partner_id: partner.land, percent: 3, starts_on: yesterday });
    expect(overlap.error?.code).toBe("DT022");
    expect((await admin.client.rpc("admin_set_territory_agent", { p_territory: zone["ES-CN"], p_partner: partner.reg, p_percent: 2, p_starts_on: "2026-01-01" })).error).toBeNull();
    expect((await admin.client.rpc("admin_set_territory_agent", { p_territory: zone.ES, p_partner: partner.land, p_percent: 1, p_starts_on: "2026-01-01" })).error).toBeNull();
    const rows = await admin.client.rpc("admin_territories", { p_country: "ES" });
    const tf = rows.data.find((r: { code: string }) => r.code === "ES-TF");
    expect(tf).toMatchObject({ partner_id: partner.prov, pages: 2 });
    expect(Number(tf.percent)).toBe(5);
  });

  it("fattura pagata: chi ha portato il cliente e ogni livello con un agente prendono la loro quota", async () => {
    const today = new Date().toISOString().slice(0, 10);
    const res = await admin.client.rpc("admin_issue_invoice", {
      p_org: org, p_issued_on: today, p_lines: [{ description: "Business, un anno", quantity: 1, unit_cents: 10000 }],
      p_tax_name: "IGIC", p_tax_rate: 7, p_currency: "EUR",
    });
    expect(res.error).toBeNull();
    invoice = res.data;
    expect((await admin.client.rpc("admin_set_invoice_paid", { p_id: invoice, p_paid_on: today })).error).toBeNull();
    const list = await admin.client.rpc("admin_list_commissions", { p_status: "due", p_partner: null });
    const mine = list.data.filter((c: { organization_name: string }) => c.organization_name === `Case ${tag}`);
    const amount = (p: string) => mine.filter((c: { partner_id: string }) => c.partner_id === p).map((c: { amount_cents: number }) => c.amount_cents);
    expect(amount(partner.ref)).toEqual([1000]);
    expect(amount(partner.prov)).toEqual([333]); // 2 pagine su 3 a Tenerife, 5 %
    expect(amount(partner.reg)).toEqual([200]); // tutte e 3 alle Canarie, 2 %
    expect(amount(partner.land)).toEqual([100]); // Spagna, 1 %
    // Las Palmas non ha agente: la sua parte resta all'azienda.
    expect(mine).toHaveLength(4);
  });

  it("ogni agente vede solo le sue zone e le sue provvigioni; il titolare non vede nulla", async () => {
    const zones = await prov.client.rpc("my_territories");
    expect(zones.data).toHaveLength(1);
    expect(zones.data[0]).toMatchObject({ code: "ES-TF", customers: [{ name: `Case ${tag}`, pages: 2 }] });
    const comm = await prov.client.rpc("my_commissions");
    expect(comm.data.map((c: { amount_cents: number }) => c.amount_cents)).toEqual([333]);
    expect((await prov.client.from("commissions").select("partner_id")).data?.every((c) => c.partner_id === partner.prov)).toBe(true);
    expect((await owner.client.from("commissions").select("id")).data).toEqual([]);
    expect((await owner.client.from("territory_agents").select("id")).data).toEqual([]);
    expect((await owner.client.rpc("my_territories")).data).toEqual([]);
  });

  it("pagate e poi annullate: le da pagare si annullano, quelle pagate si compensano", async () => {
    expect((await admin.client.rpc("admin_mark_commissions_paid", { p_partner: partner.prov, p_currency: "EUR", p_paid_on: null })).data).toBe(1);
    expect((await admin.client.rpc("admin_cancel_invoice", { p_id: invoice, p_reason: "Prova" })).error).toBeNull();
    const rows = (await adminClient().from("commissions").select("partner_id, status, amount_cents").eq("invoice_id", invoice)).data ?? [];
    const of = (p: string) => rows.filter((r) => r.partner_id === p).map((r) => `${r.status}:${r.amount_cents}`).sort();
    expect(of(partner.prov)).toEqual(["due:-333", "paid:333"]);
    expect(of(partner.reg)).toEqual(["void:200"]);
    expect(of(partner.ref)).toEqual(["void:1000"]);
  });

  it("provvigioni libere: accordo del partner, poi accordo per un solo cliente (solo l'admin)", async () => {
    const today = new Date().toISOString().slice(0, 10);
    expect((await owner.client.rpc("admin_set_partner_percent", { p_partner: partner.ref, p_percent: 30 })).error).not.toBeNull();
    expect((await ref.client.rpc("admin_set_referral_percent", { p_organization: org, p_percent: 30 })).error).not.toBeNull();
    const refAmount = async () => {
      const res = await admin.client.rpc("admin_issue_invoice", {
        p_org: org, p_issued_on: today, p_lines: [{ description: "Pro", quantity: 1, unit_cents: 10000 }],
        p_tax_name: "IGIC", p_tax_rate: 7, p_currency: "EUR",
      });
      expect(res.error).toBeNull();
      expect((await admin.client.rpc("admin_set_invoice_paid", { p_id: res.data, p_paid_on: today })).error).toBeNull();
      const rows = (await adminClient().from("commissions").select("amount_cents, percent").eq("invoice_id", res.data).eq("role", "referral")).data ?? [];
      return rows.map((r) => r.amount_cents);
    };
    expect((await admin.client.rpc("admin_set_partner_percent", { p_partner: partner.ref, p_percent: 15 })).error).toBeNull();
    expect(await refAmount()).toEqual([1500]);
    expect((await admin.client.rpc("admin_set_referral_percent", { p_organization: org, p_percent: 20 })).error).toBeNull();
    const info = await admin.client.rpc("admin_customer_referral", { p_organization: org });
    expect(info.data).toMatchObject({ effective: 20 });
    expect(await refAmount()).toEqual([2000]);
    // Vuoto: si torna all'accordo del partner, poi alla proposta del tipo.
    await admin.client.rpc("admin_set_referral_percent", { p_organization: org, p_percent: null as unknown as number });
    await admin.client.rpc("admin_set_partner_percent", { p_partner: partner.ref, p_percent: null as unknown as number });
    expect(await refAmount()).toEqual([1000]);
    // Zero: nessuna provvigione per quel cliente.
    await admin.client.rpc("admin_set_referral_percent", { p_organization: org, p_percent: 0 });
    expect(await refAmount()).toEqual([]);
  });
});
