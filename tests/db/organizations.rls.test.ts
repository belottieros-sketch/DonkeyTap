import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  adminClient,
  anonClient,
  contractVersion,
  createInviteCode,
  createTestUser,
  deleteTestUser,
  type TestUser,
} from "./helpers";

// Test dei permessi con due account (CLAUDE.md, "Come lavorare" punto 3).
describe("RLS T0: organizzazioni e impostazioni utente", () => {
  let a: TestUser;
  let b: TestUser;
  let orgA: string;
  const createdOrgs: string[] = [];

  beforeAll(async () => {
    a = await createTestUser("a");
    b = await createTestUser("b");
    const { data, error } = await a.client.rpc("start_organization", {
      p_invite: await createInviteCode(),
      p_name: "Ristorante di prova A",
      p_contract_version: await contractVersion(),
    });
    expect(error).toBeNull();
    orgA = data as string;
    createdOrgs.push(orgA);
  });

  afterAll(async () => {
    // Prima le organizzazioni: un titolare unico non si può rimuovere da solo.
    if (createdOrgs.length) {
      await adminClient().from("organizations").delete().in("id", createdOrgs);
    }
    await deleteTestUser(a);
    await deleteTestUser(b);
  });

  it("chi crea l'organizzazione ne diventa titolare, con i valori predefiniti", async () => {
    const { data: org } = await a.client
      .from("organizations")
      .select("name, country, timezone, currency")
      .eq("id", orgA)
      .single();
    expect(org).toEqual({
      name: "Ristorante di prova A",
      country: "ES",
      timezone: "Atlantic/Canary",
      currency: "EUR",
    });

    const { data: members } = await a.client
      .from("organization_members")
      .select("user_id, role")
      .eq("organization_id", orgA);
    expect(members).toEqual([{ user_id: a.id, role: "owner" }]);
  });

  it("un secondo account non vede l'organizzazione né i membri del primo", async () => {
    const { data: orgs } = await b.client.from("organizations").select("id").eq("id", orgA);
    expect(orgs).toEqual([]);

    const { data: members } = await b.client
      .from("organization_members")
      .select("user_id")
      .eq("organization_id", orgA);
    expect(members).toEqual([]);
  });

  it("un secondo account non modifica l'organizzazione del primo", async () => {
    const { data } = await b.client
      .from("organizations")
      .update({ name: "Rubata" })
      .eq("id", orgA)
      .select("id");
    expect(data ?? []).toEqual([]);

    const { data: org } = await a.client
      .from("organizations")
      .select("name")
      .eq("id", orgA)
      .single();
    expect(org?.name).toBe("Ristorante di prova A");
  });

  it("un secondo account non può farsi aggiungere come membro", async () => {
    const { error } = await b.client
      .from("organization_members")
      .insert({ organization_id: orgA, user_id: b.id, role: "owner" });
    expect(error).not.toBeNull();
  });

  it("nessuno crea organizzazioni scrivendo direttamente nella tabella", async () => {
    const { error } = await b.client.from("organizations").insert({ name: "Diretta" });
    expect(error).not.toBeNull();
  });

  it("il titolare unico non può togliersi il ruolo", async () => {
    const { error } = await a.client
      .from("organization_members")
      .update({ role: "editor" })
      .eq("organization_id", orgA)
      .eq("user_id", a.id);
    expect(error).not.toBeNull();
  });

  it("un fuso orario inesistente viene rifiutato", async () => {
    const { error } = await a.client
      .from("organizations")
      .update({ timezone: "Atlantic/Atlantide" })
      .eq("id", orgA);
    expect(error).not.toBeNull();
  });

  it("ogni utente legge solo le proprie impostazioni", async () => {
    const { data } = await b.client.from("user_settings").select("user_id");
    expect(data).toEqual([{ user_id: b.id }]);
  });

  it("l'utente cambia la propria lingua ma non può nominarsi admin", async () => {
    const lang = await a.client
      .from("user_settings")
      .update({ ui_language: "it" })
      .eq("user_id", a.id);
    expect(lang.error).toBeNull();

    const role = await a.client
      .from("user_settings")
      .update({ platform_role: "admin" })
      .eq("user_id", a.id);
    expect(role.error).not.toBeNull();

    const { data } = await a.client
      .from("user_settings")
      .select("ui_language, platform_role")
      .eq("user_id", a.id)
      .single();
    expect(data).toEqual({ ui_language: "it", platform_role: "user" });
  });

  it("un visitatore senza account non legge nessuna tabella", async () => {
    const anon = anonClient();
    for (const table of ["organizations", "organization_members", "user_settings"]) {
      const { data, error } = await anon.from(table).select("*");
      expect(error !== null || (data ?? []).length === 0).toBe(true);
    }
    const { error } = await anon.rpc("create_organization", { org_name: "Anonima" });
    expect(error).not.toBeNull();
  });

  it("il controllo di salute risponde anche ai visitatori", async () => {
    const { data, error } = await anonClient().rpc("health");
    expect(error).toBeNull();
    expect(data).toBe("ok");
  });
});
