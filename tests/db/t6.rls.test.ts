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

// T6 (docs/PIANO-T6.md): admin con doppio fattore, partner e attribuzioni,
// bozze regalo, statistiche (R5), segnalazioni e cancellazione. Sempre con più
// account: nessuno vede i dati di un altro.
describe("RLS T6", () => {
  let admin: TestUser;
  let agent: TestUser;
  let referrer: TestUser;
  let ownerA: TestUser;
  let ownerB: TestUser;
  let stranger: TestUser;
  let agentCode: string;
  let referrerCode: string;
  const orgs: string[] = [];
  const run = randomUUID().slice(0, 8);

  const start = async (user: TestUser, invite: string, name: string, ref: string | null = null) => {
    const res = await user.client.rpc("start_organization", {
      p_invite: invite,
      p_name: name,
      p_contract_version: await contractVersion(),
      p_ref: ref,
    });
    if (res.error) throw res.error;
    if (res.data) orgs.push(res.data as string);
    return res.data as string | null;
  };

  beforeAll(async () => {
    admin = await createTestUser("t6-admin");
    agent = await createTestUser("t6-agente");
    referrer = await createTestUser("t6-segnalatore");
    ownerA = await createTestUser("t6-titolare-a");
    ownerB = await createTestUser("t6-titolare-b");
    stranger = await createTestUser("t6-estraneo");
    await promoteToAdmin(admin);
    const a = await admin.client.rpc("admin_set_partner", { p_email: agent.email, p_kind: "agent" });
    const r = await admin.client.rpc("admin_set_partner", { p_email: referrer.email, p_kind: "referrer" });
    if (a.error || r.error) throw a.error ?? r.error;
    agentCode = (a.data as { code: string }).code;
    referrerCode = (r.data as { code: string }).code;
  });

  afterAll(async () => {
    if (orgs.length) await adminClient().from("organizations").delete().in("id", orgs);
    for (const user of [admin, agent, referrer, ownerA, ownerB, stranger]) await deleteTestUser(user);
  });

  it("admin: senza doppio fattore non vede nulla; con il doppio fattore sì, e resta il registro", async () => {
    const half = await createTestUser("t6-admin-1f");
    try {
      await promoteToAdmin(half, false);
      expect((await half.client.rpc("admin_status")).data).toEqual({ admin: true, aal: "aal1" });
      expect((await half.client.rpc("admin_search_profiles", { p_query: "" })).error).not.toBeNull();
      expect((await half.client.rpc("admin_list_partners")).error).not.toBeNull();
      expect((await half.client.from("audit_log").select("id")).data).toEqual([]);
    } finally {
      await deleteTestUser(half);
    }
    expect((await admin.client.rpc("admin_status")).data).toEqual({ admin: true, aal: "aal2" });
    expect((await admin.client.rpc("admin_search_profiles", { p_query: "" })).error).toBeNull();
    const log = await admin.client.from("audit_log").select("action").eq("actor_id", admin.id);
    expect(log.data?.map((row) => row.action)).toContain("partner.set");
    // Utente normale: niente admin, niente registro.
    expect((await stranger.client.rpc("admin_list_partners")).error).not.toBeNull();
    expect((await stranger.client.from("audit_log").select("id")).data).toEqual([]);
    const insert = await stranger.client.from("audit_log").insert({ action: "fake.x", target_type: "x" });
    expect(insert.error).not.toBeNull();
  });

  it("partner: il codice vale come invito (P1) e l'attribuzione resta al primo codice valido", async () => {
    // Codice del segnalatore scritto come invito: niente altro codice, attribuzione "code".
    const orgA = await start(ownerA, referrerCode.toLowerCase(), `Ristorante A ${run}`, agentCode);
    expect(orgA).not.toBeNull();
    // Invito normale + link dell'agente: attribuzione "link".
    const orgB = await start(ownerB, await createInviteCode(), `Casa B ${run}`, agentCode);
    const refs = await admin.client.from("referrals").select("organization_id, source, partner_kind").in("organization_id", [orgA, orgB]);
    expect(refs.data).toEqual(
      expect.arrayContaining([
        { organization_id: orgA, source: "code", partner_kind: "referrer" },
        { organization_id: orgB, source: "link", partner_kind: "agent" },
      ]),
    );
    // Chi usa il proprio codice non si attribuisce il cliente.
    const own = await start(referrer, referrerCode, `Mia ${run}`);
    expect((await admin.client.from("referrals").select("organization_id").eq("organization_id", own!)).data).toEqual([]);
  });

  it("partner: ognuno vede solo il suo codice e i suoi clienti, nessuno li cambia", async () => {
    const mine = (await referrer.client.rpc("my_partner")).data as { code: string; clients: { name: string }[] };
    expect(mine.code).toBe(referrerCode);
    expect(mine.clients.map((c) => c.name)).toEqual([`Ristorante A ${run}`]);
    expect((await stranger.client.rpc("my_partner")).data).toBeNull();
    expect((await referrer.client.from("partners").select("code")).data).toEqual([{ code: referrerCode }]);
    expect((await stranger.client.from("partners").select("code")).data).toEqual([]);
    expect((await referrer.client.from("referrals").select("*")).data).toEqual([]);
    const upd = await referrer.client.from("partners").update({ kind: "agent" }).eq("code", referrerCode).select();
    expect(upd.data ?? []).toEqual([]);
    // Codice di un partner disattivato: non vale più.
    expect((await anonClient().rpc("partner_code_valid", { p_code: agentCode })).data).toBe(true);
    expect((await anonClient().rpc("invite_code_valid", { p_code: `X${run}` })).data).toBe(false);
  });

  it("bozze regalo: le prepara solo un agente o l'admin; prima del riscatto non si pubblica (P3)", async () => {
    expect((await referrer.client.rpc("create_gift_draft", { p_name: "No" })).error).not.toBeNull();
    expect((await stranger.client.rpc("create_gift_draft", { p_name: "No" })).error).not.toBeNull();
    const gift = await agent.client.rpc("create_gift_draft", { p_name: `Regalo ${run}` });
    expect(gift.error).toBeNull();
    const { organization_id: giftOrg, code } = gift.data as { organization_id: string; code: string };
    orgs.push(giftOrg);
    expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    const created = await agent.client.rpc("create_profile", {
      p_org: giftOrg, p_template: "restaurant", p_name: "Regalo", p_slug: `regalo-${run}`, p_language: "es",
    });
    expect(created.error).toBeNull();
    const profile = created.data as string;
    const publish = await agent.client.from("profiles").update({ status: "published" }).eq("id", profile);
    expect(publish.error?.message).toMatch(/riscatto/);

    // Chi ha il codice vede solo nome e pagine; un codice sbagliato non dice nulla.
    const preview = (await anonClient().rpc("get_gift_draft", { p_code: code })).data as { status: string; organization: string };
    expect(preview).toMatchObject({ status: "ok", organization: `Regalo ${run}` });
    expect((await anonClient().rpc("get_gift_draft", { p_code: "AAAA-BBBB-CCCC" })).data).toEqual({ status: "not_found" });
    // Altri non leggono la bozza né le sue pagine.
    expect((await stranger.client.from("gift_drafts").select("*")).data).toEqual([]);
    expect((await stranger.client.from("profiles").select("id").eq("id", profile)).data).toEqual([]);
    expect((await agent.client.rpc("redeem_gift_draft", { p_code: code, p_contract_version: await contractVersion() })).data).toEqual({ status: "own" });

    // Riscatto: il titolare diventa owner, l'agente esce (P4), l'attribuzione resta.
    const redeem = await stranger.client.rpc("redeem_gift_draft", { p_code: code.toLowerCase(), p_contract_version: await contractVersion() });
    expect(redeem.data).toEqual({ status: "ok", organization_id: giftOrg });
    expect((await agent.client.from("profiles").select("id").eq("id", profile)).data).toEqual([]);
    expect((await stranger.client.from("profiles").update({ status: "published" }).eq("id", profile)).error).toBeNull();
    const ref = await admin.client.from("referrals").select("source, partner_kind").eq("organization_id", giftOrg);
    expect(ref.data).toEqual([{ source: "gift", partner_kind: "agent" }]);
    const drafts = (await agent.client.rpc("my_gift_drafts")).data as { status: string }[];
    expect(drafts.map((d) => d.status)).toEqual(["redeemed"]);
    // Il codice non vale due volte.
    expect((await ownerA.client.rpc("redeem_gift_draft", { p_code: code, p_contract_version: await contractVersion() })).data).toEqual({ status: "redeemed" });
    const agentClients = ((await agent.client.rpc("my_partner")).data as { clients: { source: string }[] }).clients;
    expect(agentClients.map((c) => c.source).sort()).toEqual(["gift", "link"]);
  });

  it("R5: statistiche solo per i membri della pagina, con totali e serie per giorno", async () => {
    const org = await createOrganization(ownerA, `Stat ${run}`);
    orgs.push(org);
    const res = await ownerA.client.rpc("create_profile", { p_org: org, p_template: "restaurant", p_name: "Stat", p_slug: `stat-${run}`, p_language: "es" });
    const profile = res.data as string;
    await ownerA.client.from("profiles").update({ status: "published" }).eq("id", profile);
    await anonClient().rpc("record_event", { p_slug: `stat-${run}`, p_kind: "call" });
    await anonClient().rpc("record_event", { p_slug: `stat-${run}`, p_kind: "call" });
    await anonClient().rpc("record_event", { p_slug: `stat-${run}`, p_kind: "share" });

    const stats = (await ownerA.client.rpc("get_profile_stats", { p_profile: profile, p_days: 7 })).data as {
      totals: Record<string, number>;
      series: { taps: number }[];
    };
    expect(stats.totals.call).toBe(2);
    expect(stats.totals.share).toBe(1);
    expect(stats.series).toHaveLength(7);
    expect(stats.series.at(-1)?.taps).toBe(3);
    const orgStats = (await ownerA.client.rpc("get_organization_stats", { p_org: org, p_days: 30 })).data as {
      profiles: { taps: number }[];
    };
    expect(orgStats.profiles.map((p) => p.taps)).toEqual([3]);
    expect((await ownerB.client.rpc("get_profile_stats", { p_profile: profile })).error).not.toBeNull();
    expect((await ownerB.client.rpc("get_organization_stats", { p_org: org })).error).not.toBeNull();
    expect((await anonClient().rpc("get_profile_stats", { p_profile: profile })).error).not.toBeNull();
  });

  it("P6: chiunque segnala una pagina pubblicata, con un limite; solo l'admin legge", async () => {
    const org = await createOrganization(ownerB, `Segn ${run}`);
    orgs.push(org);
    const res = await ownerB.client.rpc("create_profile", { p_org: org, p_template: "person", p_name: "Segn", p_slug: `segn-${run}`, p_language: "es" });
    await ownerB.client.from("profiles").update({ status: "published" }).eq("id", res.data as string);
    const client = `10.0.0.${run}`;
    for (let i = 0; i < 3; i++) {
      const ok = await anonClient().rpc("report_profile", { p_slug: `segn-${run}`, p_reason: "scam", p_note: "x", p_client: client });
      expect(ok.data).toEqual({ status: "ok" });
    }
    expect((await anonClient().rpc("report_profile", { p_slug: `segn-${run}`, p_reason: "scam", p_client: client })).data).toEqual({ status: "wait" });
    expect((await anonClient().rpc("report_profile", { p_slug: `segn-${run}`, p_reason: "boh", p_client: "y" })).data).toEqual({ status: "invalid" });
    expect((await ownerB.client.from("abuse_reports").select("*")).data ?? []).toEqual([]);
    expect((await ownerB.client.rpc("admin_list_reports")).error).not.toBeNull();
    const list = (await admin.client.rpc("admin_list_reports")).data as { slug: string; id: number }[];
    const mine = list.filter((r) => r.slug === `segn-${run}`);
    expect(mine).toHaveLength(3);
    await admin.client.rpc("admin_close_report", { p_id: mine[0].id });
    expect(((await admin.client.rpc("admin_list_reports")).data as { slug: string }[]).filter((r) => r.slug === `segn-${run}`)).toHaveLength(2);
  });

  it("P7: il QR di una pagina cancellata dice 'non più disponibile'; l'unico titolare elimina prima l'organizzazione", async () => {
    const user = await createTestUser("t6-cancella");
    const helper = await createTestUser("t6-collab");
    try {
      const org = await createOrganization(user, `Via ${run}`);
      const res = await user.client.rpc("create_profile", { p_org: org, p_template: "person", p_name: "Via", p_slug: `via-${run}`, p_language: "es" });
      const qr = await user.client.from("qr_codes").select("code").eq("profile_id", res.data as string).single();
      expect((await user.client.rpc("delete_my_account")).data).toEqual({ status: "has_organizations" });
      // Un collaboratore non elimina l'organizzazione.
      await adminClient().from("organization_members").insert({ organization_id: org, user_id: helper.id, role: "editor" });
      expect((await helper.client.rpc("delete_my_organization", { p_org: org })).data).toEqual({ status: "forbidden" });
      expect((await user.client.rpc("delete_my_organization", { p_org: org })).data).toEqual({ status: "ok" });
      expect((await anonClient().rpc("scan_qr", { p_code: qr.data!.code, p_count: false })).data).toEqual({ status: "retired" });
      expect((await user.client.rpc("delete_my_account")).data).toEqual({ status: "ok" });
    } finally {
      await deleteTestUser(user);
      await deleteTestUser(helper);
    }
  });
});
