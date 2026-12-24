import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  adminClient,
  anonClient,
  contractVersion,
  createInviteCode,
  createTestUser,
  deleteTestUser,
  promoteToAdmin,
  type TestUser,
} from "./helpers";

// Registrazione libera (docs/PIANO-REGISTRAZIONE.md): senza invito, una sola
// organizzazione "open" per account, una pagina, limite per rete, noindex
// finché l'admin non verifica. Sempre con più account.
describe("RLS registrazione libera", () => {
  let admin: TestUser;
  let open: TestUser;
  let other: TestUser;
  let invited: TestUser;
  const orgs: string[] = [];
  const run = randomUUID().slice(0, 8);
  const net = (n: string) => `10.${run}.${n}`;

  const start = async (user: TestUser, opts: { invite?: string; open?: boolean; client?: string } = {}) => {
    const res = await user.client.rpc("start_organization", {
      p_invite: opts.invite ?? "",
      p_name: `Open ${run}`,
      p_contract_version: await contractVersion(),
      p_open: opts.open ?? false,
      p_client: opts.client ?? null,
    });
    if (res.data) orgs.push(res.data as string);
    return res;
  };

  const page = (user: TestUser, org: string, slug: string) =>
    user.client.rpc("create_profile", { p_org: org, p_template: "person", p_name: slug, p_slug: slug, p_language: "it" });

  const setting = (key: string, value: unknown) =>
    adminClient().from("platform_settings").update({ value }).eq("key", key);

  beforeAll(async () => {
    admin = await createTestUser("open-admin");
    open = await createTestUser("open-a");
    other = await createTestUser("open-b");
    invited = await createTestUser("open-invitato");
    await promoteToAdmin(admin);
    await setting("open_signups_per_hour", 1000);
  });

  afterAll(async () => {
    await setting("open_signups_per_hour", 30);
    await setting("open_signup", true);
    if (orgs.length) await adminClient().from("organizations").delete().in("id", orgs);
    await Promise.all([admin, open, other, invited].map(deleteTestUser));
  });

  it("senza invito e senza p_open non nasce niente (come prima)", async () => {
    const res = await start(other);
    expect(res.error).toBeNull();
    expect(res.data).toBeNull();
  });

  it("p_open crea un'organizzazione 'open' con una pagina sola", async () => {
    const res = await start(open, { open: true, client: net("1") });
    expect(res.error).toBeNull();
    const org = res.data as string;
    const { data } = await open.client.from("organizations").select("signup_source, profile_limit").eq("id", org).single();
    expect(data).toEqual({ signup_source: "open", profile_limit: 1 });

    expect((await page(open, org, `uno-${run}`)).error).toBeNull();
    const second = await page(open, org, `due-${run}`);
    expect(second.error?.code).toBe("DT003");
  });

  it("profile_room: posto finito per il membro, niente per gli estranei, email dall'admin", async () => {
    const { data: org } = await open.client.from("organizations").select("id").eq("signup_source", "open").single();
    const mine = await open.client.rpc("profile_room", { p_org: org!.id });
    expect(mine.data).toMatchObject({ can_add: false, used: 1, limit: 1, contact_email: null });
    expect((await other.client.rpc("profile_room", { p_org: org!.id })).data).toBeNull();
    expect((await other.client.rpc("admin_set_setting", { p_key: "contact_email", p_value: "a@b.es" })).error).not.toBeNull();
    await setting("contact_email", "ciao@esempio.es");
    expect((await open.client.rpc("profile_room", { p_org: org!.id })).data).toMatchObject({ contact_email: "ciao@esempio.es" });
    await setting("contact_email", "");
  });

  it("il limite non si aggira con un inserimento diretto né cambiando l'organizzazione", async () => {
    const { data: org } = await open.client.from("organizations").select("id").eq("signup_source", "open").single();
    const ins = await open.client.from("profiles").insert({
      organization_id: org!.id, profile_type: "person", template: "person", slug: `tre-${run}`,
    });
    expect(ins.error).not.toBeNull();
    const upd = await open.client.from("organizations").update({ profile_limit: null }).eq("id", org!.id);
    expect(upd.error).not.toBeNull();
  });

  it("una sola organizzazione 'open' per account", async () => {
    const res = await start(open, { open: true, client: net("2") });
    expect(res.error?.code).toBe("DT002");
  });

  it("chi arriva con un invito non ha limiti", async () => {
    const res = await start(invited, { invite: await createInviteCode() });
    const org = res.data as string;
    const { data } = await invited.client.from("organizations").select("signup_source, profile_limit").eq("id", org).single();
    expect(data).toEqual({ signup_source: "invite", profile_limit: null });
    expect((await page(invited, org, `inv-a-${run}`)).error).toBeNull();
    expect((await page(invited, org, `inv-b-${run}`)).error).toBeNull();
  });

  it("limite per rete e interruttore dell'admin", async () => {
    await setting("open_signups_per_network_day", 1);
    try {
      // La rete 1 ha già usato la sua registrazione.
      expect((await anonClient().rpc("open_signup_status", { p_client: net("1") })).data).toBe("wait");
      expect((await start(other, { open: true, client: net("1") })).error?.code).toBe("P0429");
      expect((await anonClient().rpc("open_signup_status", { p_client: net("9") })).data).toBe("ok");

      await setting("open_signup", false);
      expect((await anonClient().rpc("open_signup_status", { p_client: net("9") })).data).toBe("closed");
      expect((await start(other, { open: true, client: net("9") })).error?.code).toBe("DT001");
    } finally {
      await setting("open_signups_per_network_day", 5);
      await setting("open_signup", true);
    }
  });

  it("le tabelle nuove non si leggono né si scrivono dai client", async () => {
    for (const table of ["platform_settings", "open_signups", "reserved_slugs"]) {
      const read = await open.client.from(table).select("*");
      expect(read.data ?? []).toEqual([]);
      const write = await anonClient().from(table).insert({});
      expect(write.error).not.toBeNull();
    }
    expect((await open.client.rpc("admin_set_setting", { p_key: "open_signup", p_value: false })).error).not.toBeNull();
    expect((await open.client.rpc("admin_get_settings")).error).not.toBeNull();
  });

  it("indirizzi riservati e controllo anonimo dell'indirizzo", async () => {
    const anon = anonClient();
    expect((await anon.rpc("slug_check", { p_slug: "admin" })).data).toBe("taken");
    expect((await anon.rpc("slug_check", { p_slug: "x" })).data).toBe("invalid");
    expect((await anon.rpc("slug_check", { p_slug: `uno-${run}` })).data).toBe("taken");
    expect((await anon.rpc("slug_check", { p_slug: `libero-${run}` })).data).toBe("ok");
    const { data: org } = await invited.client.from("organizations").select("id").limit(1).single();
    expect((await page(invited, org!.id, "rubrica")).error).not.toBeNull();
  });

  it("pagina 'open' pubblicata: noindex finché l'admin non la verifica; il limite lo alza solo l'admin", async () => {
    const slug = `uno-${run}`;
    const { data: prof } = await open.client.from("profiles").select("id, organization_id").eq("slug", slug).single();
    await adminClient().from("tiles").insert({
      screen_id: (await adminClient().from("screens").select("id").eq("profile_id", prof!.id).single()).data!.id,
      type: "link", label: { it: "Sito" }, icon: "globe", config: { url: "https://example.com" }, position: 0, visible: true,
    });
    const pub = await open.client.from("profiles").update({ status: "published" }).eq("id", prof!.id);
    expect(pub.error).toBeNull();

    const before = await anonClient().rpc("get_public_screen", { p_slug: slug });
    expect(before.data.screen.noindex).toBe(true);

    const ver = await admin.client.rpc("admin_update_profile", { p_profile: prof!.id, p_verified: true });
    expect(ver.error).toBeNull();
    const after = await anonClient().rpc("get_public_screen", { p_slug: slug });
    expect(after.data.screen.noindex).toBe(false);

    expect((await open.client.rpc("admin_set_profile_limit", { p_org: prof!.organization_id, p_limit: 5 })).error).not.toBeNull();
    expect((await admin.client.rpc("admin_set_profile_limit", { p_org: prof!.organization_id, p_limit: 2 })).error).toBeNull();
    expect((await page(open, prof!.organization_id, `due-${run}`)).error).toBeNull();

    const list = await admin.client.rpc("admin_search_profiles", { p_query: run, p_unverified_open: true });
    expect(list.error).toBeNull();
    const slugs = (list.data as { slug: string }[]).map((p) => p.slug);
    expect(slugs).toContain(`due-${run}`);
    expect(slugs).not.toContain(slug);
  });
});
