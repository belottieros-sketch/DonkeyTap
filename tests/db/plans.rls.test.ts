import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { anonClient, createTestUser, deleteTestUser, promoteToAdmin, type TestUser } from "./helpers";

// Piani e prezzi del sito (decisione di Eros del 2026-12-24): chiunque legge i
// prezzi dei piani visibili; li cambia solo l'admin con il doppio fattore.
describe("RLS piani e prezzi", () => {
  let admin: TestUser;
  let owner: TestUser;

  beforeAll(async () => {
    admin = await createTestUser("plans-admin");
    owner = await createTestUser("plans-owner");
    await promoteToAdmin(admin);
  });

  afterAll(async () => {
    await admin.client.rpc("admin_delete_plan_price", { p_key: "pro", p_currency: "CHF" });
    await admin.client.rpc("admin_set_plan", { p_key: "business", p_visible: true, p_max_profiles: 3 });
    await Promise.all([admin, owner].map(deleteTestUser));
  });

  it("chiunque legge i piani con i prezzi, nessuno legge le tabelle direttamente", async () => {
    const { data, error } = await anonClient().rpc("get_public_plans");
    expect(error).toBeNull();
    const plans = data as { key: string; maxProfiles: number | null; contactOnly: boolean; prices: { currency: string; yearly: number; monthly: number }[] }[];
    expect(plans.map((p) => p.key)).toEqual(["free", "pro", "business", "enterprise"]);
    expect(plans.find((p) => p.key === "pro")?.prices).toContainEqual({ currency: "EUR", yearly: 1000, monthly: 1200 });
    expect(plans.find((p) => p.key === "business")?.maxProfiles).toBe(3);
    expect(plans.find((p) => p.key === "enterprise")).toMatchObject({ maxProfiles: null, contactOnly: true, prices: [] });
    expect((await anonClient().from("plans").select("key")).data ?? []).toEqual([]);
    expect((await owner.client.from("plan_prices").select("plan_key")).data ?? []).toEqual([]);
  });

  it("un titolare non cambia prezzi né piani", async () => {
    const price = await owner.client.rpc("admin_set_plan_price", { p_key: "pro", p_currency: "EUR", p_yearly: 1, p_monthly: 1 });
    expect(price.error).not.toBeNull();
    const plan = await owner.client.rpc("admin_set_plan", { p_key: "pro", p_visible: false, p_max_profiles: 1 });
    expect(plan.error).not.toBeNull();
    expect(((await anonClient().rpc("get_public_plans")).data as unknown[]).length).toBe(4);
  });

  it("l'admin aggiunge una valuta, nasconde un piano e non mette prezzi a Enterprise", async () => {
    expect((await admin.client.rpc("admin_set_plan_price", { p_key: "pro", p_currency: "chf", p_yearly: 1100, p_monthly: 1300 })).error).toBeNull();
    expect((await admin.client.rpc("admin_set_plan", { p_key: "business", p_visible: false, p_max_profiles: 3 })).error).toBeNull();
    const plans = (await anonClient().rpc("get_public_plans")).data as { key: string; prices: { currency: string }[] }[];
    expect(plans.map((p) => p.key)).toEqual(["free", "pro", "enterprise"]);
    expect(plans.find((p) => p.key === "pro")?.prices.map((p) => p.currency)).toEqual(["CHF", "EUR"]);
    const enterprise = await admin.client.rpc("admin_set_plan_price", { p_key: "enterprise", p_currency: "EUR", p_yearly: 1, p_monthly: 1 });
    expect(enterprise.error).not.toBeNull();
  });
});
