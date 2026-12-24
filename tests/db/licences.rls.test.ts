import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminClient, anonClient, contractVersion, createTestUser, deleteTestUser, promoteToAdmin, type TestUser } from "./helpers";

// Licenze gratuite (decisioni di Eros del 2026-12-24): chiunque invia una
// richiesta e legge il contatore; solo l'admin con il doppio fattore legge le
// richieste e le approva. Il codice approvato crea pagine «fondatore» e porta
// il limite di pagine scelto.
const request = (client: string, company = "Bar Esempio SL") => ({
  p_company: company,
  p_address: "Calle Mayor 1, Adeje",
  p_country: "ES",
  p_vat: "B12345678",
  p_business: "restaurant",
  p_pages: 2,
  p_contact: "Ana Prueba",
  p_email: "ana@example.com",
  p_phone: "+34 600 000 000",
  p_message: "",
  p_language: "es",
  p_client: client,
});

describe("RLS licenze gratuite", () => {
  let admin: TestUser;
  let owner: TestUser;
  let founder: TestUser;
  let requestId = "";
  let code = "";

  beforeAll(async () => {
    admin = await createTestUser("licence-admin");
    owner = await createTestUser("licence-owner");
    founder = await createTestUser("licence-founder");
    await promoteToAdmin(admin);
  });

  afterAll(async () => {
    await adminClient().from("license_requests").delete().like("company_name", "%Esempio%");
    await Promise.all([admin, owner, founder].map(deleteTestUser));
  });

  it("un visitatore invia la richiesta e legge il contatore, ma non le richieste", async () => {
    const { data, error } = await anonClient().rpc("submit_license_request", request(randomUUID()));
    expect(error).toBeNull();
    requestId = data as string;
    const counter = (await anonClient().rpc("get_free_licences")).data as { total: number; given: number };
    expect(counter.total).toBeGreaterThan(0);
    expect(typeof counter.given).toBe("number");
    expect((await anonClient().from("license_requests").select("id")).data ?? []).toEqual([]);
    expect((await owner.client.from("license_requests").select("id")).data ?? []).toEqual([]);
  });

  it("dati non validi e troppe richieste dalla stessa rete vengono rifiutati", async () => {
    const bad = await anonClient().rpc("submit_license_request", { ...request(randomUUID()), p_email: "non-email" });
    expect(bad.error).not.toBeNull();
    const net = randomUUID();
    for (let i = 0; i < 3; i++) expect((await anonClient().rpc("submit_license_request", request(net, `Esempio ${i}`))).error).toBeNull();
    const fourth = await anonClient().rpc("submit_license_request", request(net, "Esempio 4"));
    expect(fourth.error?.code).toBe("P0429");
  });

  it("un titolare non legge né approva le richieste", async () => {
    expect((await owner.client.rpc("admin_list_license_requests")).error).not.toBeNull();
    expect((await owner.client.rpc("admin_review_license_request", { p_id: requestId, p_approve: true })).error).not.toBeNull();
  });

  it("l'admin approva: il codice crea un'organizzazione con 2 pagine e pagine «fondatore»", async () => {
    const before = ((await anonClient().rpc("get_free_licences")).data as { given: number }).given;
    const list = (await admin.client.rpc("admin_list_license_requests")).data as { id: string; status: string }[];
    expect(list.find((r) => r.id === requestId)?.status).toBe("new");
    const approved = await admin.client.rpc("admin_review_license_request", { p_id: requestId, p_approve: true, p_pages: 2 });
    expect(approved.error).toBeNull();
    code = approved.data as string;
    expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    // Già esaminata: non si approva due volte.
    expect((await admin.client.rpc("admin_review_license_request", { p_id: requestId, p_approve: true })).error).not.toBeNull();

    const org = await founder.client.rpc("start_organization", { p_invite: code, p_name: "Bar Esempio", p_contract_version: await contractVersion() });
    expect(org.error).toBeNull();
    const room = (await founder.client.rpc("profile_room", { p_org: org.data })).data as { limit: number };
    expect(room.limit).toBe(2);
    const slug = `fondatore-${randomUUID().slice(0, 8)}`;
    const profile = await founder.client.rpc("create_profile", { p_org: org.data, p_template: "restaurant", p_name: "Bar Esempio", p_slug: slug, p_language: "es" });
    expect(profile.error).toBeNull();
    const { data: row } = await adminClient().from("profiles").select("founder").eq("slug", slug).single();
    expect(row?.founder).toBe(true);
    const after = ((await anonClient().rpc("get_free_licences")).data as { given: number }).given;
    expect(after).toBe(before + 1);
  });
});
