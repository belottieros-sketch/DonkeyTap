import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminClient, anonClient, createOrganization, createTestUser, deleteTestUser, type TestUser } from "./helpers";

// T6.1: il pannello del titolare sulla schermata pubblica risponde solo ai membri
// dell'organizzazione; un secondo account e i visitatori ricevono null.
describe("RLS T6.1: pannello del titolare", () => {
  let a: TestUser;
  let b: TestUser;
  let orgA: string;
  let orgB: string;
  let profileA: string;
  const slugA = `owner-a-${randomUUID().slice(0, 8)}`;

  beforeAll(async () => {
    a = await createTestUser("owner-a");
    b = await createTestUser("owner-b");
    orgA = await createOrganization(a, "Org Owner A");
    orgB = await createOrganization(b, "Org Owner B");
    const res = await a.client.rpc("create_profile", { p_org: orgA, p_template: "rental", p_name: "Casa Prova", p_slug: slugA, p_language: "it" });
    if (res.error) throw res.error;
    profileA = res.data as string;
  });

  afterAll(async () => {
    await adminClient().from("organizations").delete().in("id", [orgA, orgB].filter(Boolean));
    await deleteTestUser(a);
    await deleteTestUser(b);
  });

  it("il titolare riceve Per iniziare con 8 voci e i numeri della settimana", async () => {
    const res = await a.client.rpc("owner_panel", { p_slug: slugA });
    expect(res.error).toBeNull();
    const panel = res.data as { id: string; checklist: { key: string; done: boolean }[]; week: { scan: number; taps: number } };
    expect(panel.id).toBe(profileA);
    expect(panel.checklist.map((c) => c.key)).toEqual(["logo", "tagline", "tiles", "bar", "wifi", "published", "qr", "scan"]);
    expect(panel.checklist.find((c) => c.key === "published")?.done).toBe(false);
    expect(panel.checklist.find((c) => c.key === "qr")?.done).toBe(false);
    expect(panel.week).toEqual({ scan: 0, taps: 0 });
  });

  it("scaricato un QR, la voce si spunta; un estraneo non può segnarlo", async () => {
    const qr = (await a.client.from("qr_codes").select("id").eq("profile_id", profileA).eq("is_primary", true).single()).data as { id: string };
    await b.client.rpc("mark_qr_downloaded", { p_qr: qr.id });
    let panel = (await a.client.rpc("owner_panel", { p_slug: slugA })).data as { checklist: { key: string; done: boolean }[] };
    expect(panel.checklist.find((c) => c.key === "qr")?.done).toBe(false);
    expect((await a.client.rpc("mark_qr_downloaded", { p_qr: qr.id })).error).toBeNull();
    panel = (await a.client.rpc("owner_panel", { p_slug: slugA })).data as { checklist: { key: string; done: boolean }[] };
    expect(panel.checklist.find((c) => c.key === "qr")?.done).toBe(true);
  });

  it("un secondo account riceve null e i visitatori non possono chiamarlo", async () => {
    const other = await b.client.rpc("owner_panel", { p_slug: slugA });
    expect(other.error).toBeNull();
    expect(other.data).toBeNull();
    const anon = await anonClient().rpc("owner_panel", { p_slug: slugA });
    expect(anon.data ?? null).toBeNull();
    expect(anon.error).not.toBeNull();
  });
});
