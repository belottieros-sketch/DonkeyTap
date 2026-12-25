import { randomBytes, randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminClient, anonClient, createOrganization, createTestUser, deleteTestUser, promoteToAdmin, type TestUser } from "./helpers";

// Fase 5 del sito (docs/PIANO-SITO.md): visite e risultati contati senza dati
// della persona; nessun visitatore e nessun titolare li legge, solo l'admin
// con il doppio fattore. Ogni prova usa una campagna sua, così i test che
// girano insieme non si mescolano.
const campaign = `t${randomBytes(6).toString("hex")}`;

const message = (client: string, name = "Prova Contatto") => ({
  p_name: name,
  p_email: "prova@example.com",
  p_topic: "info",
  p_message: "Vorrei sapere di più.",
  p_language: "it",
  p_client: client,
  p_source: "instagram",
  p_campaign: campaign,
});

type Stats = {
  visits: number;
  by_source: { source: string; count: number }[];
  campaigns: { campaign: string; visits: number; signup: number; published: number; licence: number; contact: number }[];
};

describe("RLS statistiche del sito e messaggi", () => {
  let admin: TestUser;
  let owner: TestUser;
  let org = "";

  beforeAll(async () => {
    admin = await createTestUser("site-admin");
    owner = await createTestUser("site-owner");
    await promoteToAdmin(admin);
  });

  afterAll(async () => {
    const db = adminClient();
    await db.from("contact_messages").delete().eq("campaign", campaign);
    await db.from("site_visits").delete().eq("campaign", campaign);
    await db.from("site_conversions").delete().eq("campaign", campaign);
    if (org) await db.from("organizations").delete().eq("id", org);
    await Promise.all([admin, owner].map(deleteTestUser));
  });

  it("un visitatore registra le visite ma non le legge; provenienze sconosciute diventano «diretto»", async () => {
    for (let i = 0; i < 3; i++) {
      expect((await anonClient().rpc("record_site_visit", { p_page: "prices", p_language: "it", p_source: "instagram", p_campaign: campaign })).error).toBeNull();
    }
    expect((await anonClient().rpc("record_site_visit", { p_page: "home", p_language: "it", p_source: "sconosciuta", p_campaign: campaign })).error).toBeNull();
    // Pagina o lingua non valide: nessuna riga, nessun errore.
    expect((await anonClient().rpc("record_site_visit", { p_page: "<script>", p_language: "xx", p_source: "qr", p_campaign: campaign })).error).toBeNull();
    expect((await anonClient().from("site_visits").select("*")).data ?? []).toEqual([]);
    expect((await owner.client.from("site_conversions").select("*")).data ?? []).toEqual([]);
    const rows = (await adminClient().from("site_visits").select("page, source, count").eq("campaign", campaign).order("page")).data;
    expect(rows).toEqual([
      { page: "home", source: "direct", count: 1 },
      { page: "prices", source: "instagram", count: 3 },
    ]);
  });

  it("registrazione e prima pubblicazione si contano una volta sola, con la provenienza dell'organizzazione", async () => {
    org = await createOrganization(owner, "Bar Statistiche");
    expect((await owner.client.rpc("set_organization_origin", { p_org: org, p_source: "instagram", p_campaign: campaign })).error).toBeNull();
    // Una seconda chiamata (o di un altro) non cambia nulla.
    await owner.client.rpc("set_organization_origin", { p_org: org, p_source: "google", p_campaign: campaign });
    await admin.client.rpc("set_organization_origin", { p_org: org, p_source: "google", p_campaign: campaign });
    const saved = (await adminClient().from("organizations").select("came_from, campaign").eq("id", org).single()).data;
    expect(saved).toEqual({ came_from: "instagram", campaign });

    const slug = `stat-${randomBytes(4).toString("hex")}`;
    const created = await owner.client.rpc("create_profile", { p_org: org, p_template: "restaurant", p_name: "Bar", p_slug: slug, p_language: "it" });
    expect(created.error).toBeNull();
    await owner.client.from("profiles").update({ status: "published" }).eq("id", created.data);
    await owner.client.from("profiles").update({ status: "draft" }).eq("id", created.data);
    await owner.client.from("profiles").update({ status: "published" }).eq("id", created.data);

    const conv = (await adminClient().from("site_conversions").select("kind, source, count").eq("campaign", campaign).order("kind")).data;
    expect(conv).toEqual([
      { kind: "published", source: "instagram", count: 1 },
      { kind: "signup", source: "instagram", count: 1 },
    ]);
  });

  it("messaggi: il visitatore scrive, non legge; limiti per rete; solo l'admin li gestisce", async () => {
    const sent = await anonClient().rpc("submit_contact_message", message(randomUUID()));
    expect(sent.error).toBeNull();
    const id = sent.data as string;
    expect((await anonClient().rpc("submit_contact_message", { ...message(randomUUID()), p_topic: "spam" })).error).not.toBeNull();
    expect((await anonClient().from("contact_messages").select("id")).data ?? []).toEqual([]);
    expect((await owner.client.rpc("admin_list_contact_messages")).error).not.toBeNull();

    const net = randomUUID();
    for (let i = 0; i < 3; i++) expect((await anonClient().rpc("submit_contact_message", message(net, `Prova ${i}`))).error).toBeNull();
    expect((await anonClient().rpc("submit_contact_message", message(net))).error?.code).toBe("P0429");

    const list = (await admin.client.rpc("admin_list_contact_messages")).data as { id: string; status: string; came_from: string }[];
    expect(list.find((m) => m.id === id)).toMatchObject({ status: "new", came_from: "instagram" });
    expect((await owner.client.rpc("admin_set_contact_status", { p_id: id, p_status: "closed" })).error).not.toBeNull();
    expect((await admin.client.rpc("admin_set_contact_status", { p_id: id, p_status: "closed" })).error).toBeNull();
    const closed = (await adminClient().from("contact_messages").select("status, closed_at").eq("id", id).single()).data;
    expect(closed?.status).toBe("closed");
    expect(closed?.closed_at).not.toBeNull();
  });

  it("Admin → Sito: visite e risultati per campagna, solo con il doppio fattore", async () => {
    expect((await owner.client.rpc("admin_site_stats", { p_days: 30 })).error).not.toBeNull();
    const stats = (await admin.client.rpc("admin_site_stats", { p_days: 30 })).data as Stats;
    expect(stats.visits).toBeGreaterThanOrEqual(4);
    expect(stats.campaigns.find((c) => c.campaign === campaign)).toEqual({
      campaign,
      visits: 4,
      signup: 1,
      published: 1,
      licence: 0,
      contact: 4,
    });
  });
});
