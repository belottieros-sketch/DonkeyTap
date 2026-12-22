import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  adminClient,
  anonClient,
  contractVersion,
  createInviteCode,
  createOrganization,
  createTestUser,
  deleteTestUser,
  promoteToAdmin,
  type TestUser,
} from "./helpers";

// T2: registrazione solo su invito con contratto (C3), collaboratori,
// anteprima delle bozze, nuova pagina da modello e logo nello Storage.
// Test dei permessi con due account (A e B) più un collaboratore (C).

// PNG 1×1 trasparente.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

describe("RLS T2: inviti e contratto", () => {
  let a: TestUser;
  const orgs: string[] = [];

  beforeAll(async () => {
    a = await createTestUser("invito");
  });

  afterAll(async () => {
    if (orgs.length) await adminClient().from("organizations").delete().in("id", orgs);
    await deleteTestUser(a);
  });

  it("il contratto è leggibile da tutti, i codici d'invito no", async () => {
    const docs = await anonClient().from("legal_documents").select("key, version").eq("key", "owner_contract");
    expect(docs.data?.length).toBeGreaterThanOrEqual(1);
    const code = await createInviteCode();
    const codes = await a.client.from("invite_codes").select("code").eq("code", code);
    expect(codes.data ?? []).toEqual([]);
    const anonCodes = await anonClient().from("invite_codes").select("code");
    expect(anonCodes.error !== null || (anonCodes.data ?? []).length === 0).toBe(true);
  });

  it("senza invito non si crea un'organizzazione (create_organization solo dal server)", async () => {
    const direct = await a.client.rpc("create_organization", { org_name: "Senza invito" });
    expect(direct.error).not.toBeNull();
    const wrong = await a.client.rpc("start_organization", {
      p_invite: "AAAA-BBBB-CCCC",
      p_name: "Codice sbagliato",
      p_contract_version: await contractVersion(),
    });
    expect(wrong.error).toBeNull();
    expect(wrong.data).toBeNull();
  });

  it("il contratto va accettato nella versione in vigore (C3)", async () => {
    const res = await a.client.rpc("start_organization", {
      p_invite: await createInviteCode(),
      p_name: "Senza contratto",
      p_contract_version: 0,
    });
    expect(res.error).not.toBeNull();
  });

  it("con invito e contratto: titolare, consenso registrato, codice consumato", async () => {
    const code = await createInviteCode(1);
    const version = await contractVersion();
    const res = await a.client.rpc("start_organization", { p_invite: code.toLowerCase(), p_name: "Casa Invito", p_contract_version: version });
    expect(res.error).toBeNull();
    orgs.push(res.data as string);

    const member = await a.client.from("organization_members").select("role").eq("organization_id", res.data).single();
    expect(member.data?.role).toBe("owner");
    const consent = await a.client.from("consents").select("document_key, document_version").eq("user_id", a.id);
    expect(consent.data).toEqual([{ document_key: "owner_contract", document_version: version }]);

    // Lo stesso codice (un solo uso) non vale una seconda volta.
    const again = await a.client.rpc("start_organization", { p_invite: code, p_name: "Seconda", p_contract_version: version });
    expect(again.data).toBeNull();
    const used = await adminClient().from("invite_codes").select("used_count").eq("code", code).single();
    expect(used.data?.used_count).toBe(1);
  });

  it("un codice scaduto non vale", async () => {
    const code = await createInviteCode(5, new Date(Date.now() - 60_000).toISOString());
    const res = await a.client.rpc("start_organization", { p_invite: code, p_name: "Scaduto", p_contract_version: await contractVersion() });
    expect(res.data).toBeNull();
  });

  it("invite_code_valid dice solo sì o no, anche ai visitatori", async () => {
    const good = await createInviteCode(1);
    const expired = await createInviteCode(1, new Date(Date.now() - 60_000).toISOString());
    expect((await anonClient().rpc("invite_code_valid", { p_code: good })).data).toBe(true);
    expect((await anonClient().rpc("invite_code_valid", { p_code: good.toLowerCase() })).data).toBe(true);
    expect((await anonClient().rpc("invite_code_valid", { p_code: expired })).data).toBe(false);
    expect((await anonClient().rpc("invite_code_valid", { p_code: "AAAA-BBBB-CCCC" })).data).toBe(false);
  });

  it("dopo 10 tentativi sbagliati in un'ora si ferma, anche con un codice buono", async () => {
    const version = await contractVersion();
    for (let i = 0; i < 10; i++) {
      await a.client.rpc("start_organization", { p_invite: `ZZZZ-ZZZZ-ZZ${i}${i}`, p_name: "x", p_contract_version: version });
    }
    const res = await a.client.rpc("start_organization", { p_invite: await createInviteCode(), p_name: "Bloccato", p_contract_version: version });
    expect(res.error?.message).toMatch(/Troppi tentativi/);
  });

  it("solo l'admin, con il doppio fattore (T6), crea codici d'invito", async () => {
    const denied = await a.client.rpc("create_invite_code", { p_note: "no" });
    expect(denied.error).not.toBeNull();

    const admin = await createTestUser("admin");
    try {
      await promoteToAdmin(admin, false);
      const single = await admin.client.rpc("create_invite_code", { p_note: "senza 2FA" });
      expect(single.error).not.toBeNull();
      await promoteToAdmin(admin);
      const ok = await admin.client.rpc("create_invite_code", { p_note: "Agente Sud", p_max_uses: 3 });
      expect(ok.error).toBeNull();
      expect(ok.data).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
      const list = await admin.client.from("invite_codes").select("note, max_uses").eq("code", ok.data);
      expect(list.data).toEqual([{ note: "Agente Sud", max_uses: 3 }]);
      await adminClient().from("invite_codes").delete().eq("code", ok.data);
    } finally {
      await deleteTestUser(admin);
    }
  });
});

describe("RLS T2: collaboratori, anteprima, nuova pagina e logo", () => {
  let a: TestUser;
  let b: TestUser;
  let c: TestUser;
  let orgA: string;
  let orgB: string;
  let profileA: string;
  const slug = `nuova-${randomUUID().slice(0, 8)}`;

  beforeAll(async () => {
    a = await createTestUser("a");
    b = await createTestUser("b");
    c = await createTestUser("c");
    orgA = await createOrganization(a, "Org A");
    orgB = await createOrganization(b, "Org B");
  });

  afterAll(async () => {
    await adminClient().storage.from("logos").remove([`${profileA}/logo.png`, `${profileA}/logo-c.png`]);
    await adminClient().from("organizations").delete().in("id", [orgA, orgB].filter(Boolean));
    await deleteTestUser(a);
    await deleteTestUser(b);
    await deleteTestUser(c);
  });

  it("nuova pagina da modello: bozza con una schermata, solo nella propria organizzazione", async () => {
    expect((await a.client.rpc("slug_available", { p_slug: slug })).data).toBe(true);
    expect((await a.client.rpc("slug_available", { p_slug: "trattoria-del-molo" })).data).toBe(false);

    const res = await a.client.rpc("create_profile", {
      p_org: orgA, p_template: "rental", p_name: "Casa Nuova", p_slug: slug, p_language: "it",
    });
    expect(res.error).toBeNull();
    profileA = res.data as string;

    const prof = await a.client
      .from("profiles")
      .select("status, profile_type, default_language, name, background, screens(id)")
      .eq("id", profileA)
      .single();
    expect(prof.data).toMatchObject({ status: "draft", profile_type: "rental", default_language: "it", name: { it: "Casa Nuova" } });
    expect(prof.data?.screens).toHaveLength(1);

    const intruder = await b.client.rpc("create_profile", {
      p_org: orgA, p_template: "person", p_name: "Intruso", p_slug: `intruso-${randomUUID().slice(0, 8)}`,
    });
    expect(intruder.error).not.toBeNull();
    const taken = await b.client.rpc("create_profile", { p_org: orgB, p_template: "person", p_name: "Doppio", p_slug: slug });
    expect(taken.error).not.toBeNull();
  });

  it("anteprima della bozza: sì per i membri, no per B e per i visitatori", async () => {
    const own = await a.client.rpc("get_preview_screen", { p_profile: profileA });
    expect(own.data.status).toBe("ok");
    expect(own.data.profile.slug).toBe(slug);
    const other = await b.client.rpc("get_preview_screen", { p_profile: profileA });
    expect(other.data).toEqual({ status: "not_found" });
    const anon = await anonClient().rpc("get_preview_screen", { p_profile: profileA });
    expect(anon.error).not.toBeNull();
    const pub = await anonClient().rpc("get_public_screen", { p_slug: slug });
    expect(pub.data).toEqual({ status: "not_found" });
  });

  it("logo: A carica nella cartella del suo profilo, B no; tipi e nomi controllati", async () => {
    const up = await a.client.storage.from("logos").upload(`${profileA}/logo.png`, PNG, { contentType: "image/png", upsert: true });
    expect(up.error).toBeNull();
    const set = await a.client.from("profiles").update({ logo_path: `${profileA}/logo.png` }).eq("id", profileA);
    expect(set.error).toBeNull();

    const preview = await a.client.rpc("get_preview_screen", { p_profile: profileA });
    expect(preview.data.profile.logo).toBe(`${profileA}/logo.png`);

    const intruder = await b.client.storage.from("logos").upload(`${profileA}/logo-b.png`, PNG, { contentType: "image/png" });
    expect(intruder.error).not.toBeNull();
    const overwrite = await b.client.storage.from("logos").upload(`${profileA}/logo.png`, PNG, { contentType: "image/png", upsert: true });
    expect(overwrite.error).not.toBeNull();
    const remove = await b.client.storage.from("logos").remove([`${profileA}/logo.png`]);
    expect(remove.data ?? []).toEqual([]);

    const svg = await a.client.storage
      .from("logos")
      .upload(`${profileA}/logo.svg`, Buffer.from("<svg/>"), { contentType: "image/svg+xml" });
    expect(svg.error).not.toBeNull();
    const badName = await a.client.storage.from("logos").upload(`${profileA}/../x.png`, PNG, { contentType: "image/png" });
    expect(badName.error).not.toBeNull();

    // Il percorso del logo deve stare nella cartella del profilo stesso.
    const foreign = await a.client.from("profiles").update({ logo_path: `${randomUUID()}/logo.png` }).eq("id", profileA);
    expect(foreign.error).not.toBeNull();

    // Il logo si legge senza account.
    const pub = await anonClient().storage.from("logos").download(`${profileA}/logo.png`);
    expect(pub.error).toBeNull();
  });

  it("B non crea inviti per A; C accetta solo con l'email invitata", async () => {
    const intruder = await b.client.rpc("create_org_invitation", { p_org: orgA, p_email: c.email });
    expect(intruder.error).not.toBeNull();

    const wrongEmail = await a.client.rpc("create_org_invitation", { p_org: orgA, p_email: "altra@test.donkeytap.local" });
    expect(wrongEmail.error).toBeNull();
    const refused = await c.client.rpc("accept_org_invitation", { p_token: wrongEmail.data });
    expect(refused.error).not.toBeNull();

    const invite = await a.client.rpc("create_org_invitation", { p_org: orgA, p_email: c.email.toUpperCase() });
    expect(invite.error).toBeNull();
    const token = invite.data as string;

    const info = await anonClient().rpc("get_org_invitation", { p_token: token });
    expect(info.data).toEqual({ organization: "Org A", email: c.email.toLowerCase() });
    expect((await anonClient().rpc("get_org_invitation", { p_token: "x".repeat(32) })).data).toBeNull();

    // Nel database solo l'impronta del token.
    const rows = await a.client.from("organization_invitations").select("*").eq("organization_id", orgA);
    expect(JSON.stringify(rows.data)).not.toContain(token);
    expect((await b.client.from("organization_invitations").select("id").eq("organization_id", orgA)).data).toEqual([]);

    const accepted = await c.client.rpc("accept_org_invitation", { p_token: token });
    expect(accepted.error).toBeNull();
    expect(accepted.data).toBe(orgA);
    // Un invito si usa una volta sola.
    expect((await c.client.rpc("accept_org_invitation", { p_token: token })).error).not.toBeNull();

    const members = await a.client.rpc("org_members", { p_org: orgA });
    expect(members.data.map((m: { role: string }) => m.role).sort()).toEqual(["editor", "owner"]);
    expect((await b.client.rpc("org_members", { p_org: orgA })).data).toEqual([]);
  });

  it("l'editor modifica i contenuti ma non cancella, non invita, non gestisce i membri", async () => {
    const edit = await c.client.from("profiles").update({ tagline: { it: "Vista mare" } }).eq("id", profileA).select("id");
    expect(edit.data).toHaveLength(1);
    const logo = await c.client.storage.from("logos").upload(`${profileA}/logo-c.png`, PNG, { contentType: "image/png" });
    expect(logo.error).toBeNull();

    const del = await c.client.from("profiles").delete().eq("id", profileA).select("id");
    expect(del.data ?? []).toEqual([]);
    expect((await c.client.rpc("create_org_invitation", { p_org: orgA, p_email: "x@test.donkeytap.local" })).error).not.toBeNull();
    const promote = await c.client.from("organization_members").update({ role: "owner" }).eq("user_id", c.id).select("role");
    expect(promote.data ?? []).toEqual([]);
    const kick = await c.client.from("organization_members").delete().eq("user_id", a.id).select("user_id");
    expect(kick.data ?? []).toEqual([]);

    // B, fuori dall'organizzazione, non vede nemmeno il profilo.
    expect((await b.client.from("profiles").select("id").eq("id", profileA)).data).toEqual([]);
  });
});
