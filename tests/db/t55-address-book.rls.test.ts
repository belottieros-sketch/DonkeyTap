import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminClient, anonClient, createOrganization, createTestUser, deleteTestUser, type TestUser } from "./helpers";

// T5.5 (U1, W4): rubrica dell'ospite. Due ospiti: nessuno legge o tocca la
// rubrica dell'altro; il titolare vede solo il numero dei salvataggi.
describe("RLS T5.5: rubrica dell'ospite", () => {
  let owner: TestUser;
  let a: TestUser;
  let b: TestUser;
  let org: string;
  const run = randomUUID().slice(0, 8);
  const showcaseSlug = `vetrina-${run}`;
  const houseSlug = `casa-${run}`;
  const draftSlug = `bozza-${run}`;

  type Entry = { slug: string; available: boolean; places: { slug: string }[]; name: Record<string, string> };
  const book = async (user: TestUser) => (await user.client.rpc("get_address_book")).data as Entry[];

  beforeAll(async () => {
    owner = await createTestUser("rubrica-titolare");
    a = await createTestUser("rubrica-a");
    b = await createTestUser("rubrica-b");
    org = await createOrganization(owner, "Org Rubrica");
    const make = async (slug: string, template: string) => {
      const res = await owner.client.rpc("create_profile", { p_org: org, p_template: template, p_name: slug, p_slug: slug, p_language: "it" });
      if (res.error) throw res.error;
      return res.data as string;
    };
    const showcase = await make(showcaseSlug, "rental");
    const house = await make(houseSlug, "rental");
    await make(draftSlug, "rental");
    await owner.client.from("profiles").update({ status: "published" }).in("id", [showcase, house]);
    await owner.client.from("profiles").update({ showcase_profile_id: showcase }).eq("id", house);
  });

  afterAll(async () => {
    if (org) await adminClient().from("organizations").delete().eq("id", org);
    for (const user of [owner, a, b]) await deleteTestUser(user);
  });

  it("U1: senza account non si salva e non si legge nessuna rubrica", async () => {
    const save = await anonClient().rpc("save_profile", { p_slug: showcaseSlug });
    expect(save.error).not.toBeNull();
    const read = await anonClient().rpc("get_address_book");
    expect(read.error).not.toBeNull();
    const table = await anonClient().from("saved_profiles").select("*");
    expect(table.data ?? []).toEqual([]);
  });

  it("U1: l'ospite salva la vetrina e ritrova le case; le bozze non si salvano", async () => {
    expect((await a.client.rpc("save_profile", { p_slug: showcaseSlug })).data).toEqual({ status: "ok", already: false });
    expect((await a.client.rpc("save_profile", { p_slug: showcaseSlug.toUpperCase() })).data).toEqual({ status: "ok", already: true });
    expect((await a.client.rpc("save_profile", { p_slug: draftSlug })).data).toEqual({ status: "not_found" });
    const entries = await book(a);
    expect(entries.map((e) => e.slug)).toEqual([showcaseSlug]);
    expect(entries[0].available).toBe(true);
    expect(entries[0].places.map((p) => p.slug)).toEqual([houseSlug]);
    expect((await a.client.rpc("is_profile_saved", { p_slug: showcaseSlug })).data).toBe(true);
  });

  it("U1: un secondo ospite non vede né toglie la rubrica del primo", async () => {
    expect(await book(b)).toEqual([]);
    expect((await b.client.rpc("is_profile_saved", { p_slug: showcaseSlug })).data).toBe(false);
    await b.client.from("saved_profiles").delete().eq("user_id", a.id);
    await b.client.rpc("unsave_profile", { p_slug: showcaseSlug });
    expect((await b.client.from("saved_profiles").select("*")).data).toEqual([]);
    const insert = await b.client.from("saved_profiles").insert({ user_id: b.id, profile_id: randomUUID() });
    expect(insert.error).not.toBeNull();
    expect((await book(a)).length).toBe(1);
  });

  it("U1: il titolare vede solo il numero dei salvataggi, mai chi ha salvato", async () => {
    expect((await owner.client.from("saved_profiles").select("*")).data).toEqual([]);
    const { data } = await owner.client.from("events").select("kind, count").eq("kind", "save_account");
    expect(data).toEqual([{ kind: "save_account", count: 1 }]);
  });

  it("U1: una pagina tornata in bozza resta in rubrica come non disponibile", async () => {
    await owner.client.from("profiles").update({ status: "draft" }).eq("slug", showcaseSlug);
    const entries = await book(a);
    expect(entries[0]).toMatchObject({ slug: showcaseSlug, available: false, places: [] });
    expect(Object.keys(entries[0]).sort()).toEqual(["available", "name", "places", "saved_at", "slug"]);
    await owner.client.from("profiles").update({ status: "published" }).eq("slug", showcaseSlug);
  });

  it("W4: le installazioni si contano senza dati della persona; nessuno legge i numeri", async () => {
    expect((await anonClient().rpc("record_app_event", { p_kind: "install" })).error).toBeNull();
    expect((await anonClient().rpc("record_app_event", { p_kind: "altro" })).error).toBeNull();
    expect((await a.client.from("app_stats").select("*")).data ?? []).toEqual([]);
    // Una riga al giorno per tipo: le giornate precedenti (database non ricreato) non contano.
    const { data } = await adminClient().from("app_stats").select("kind, day").eq("kind", "install").order("day", { ascending: false }).limit(1);
    expect(data ?? []).toHaveLength(1);
    const { data: others } = await adminClient().from("app_stats").select("kind").eq("kind", "altro");
    expect(others ?? []).toEqual([]);
  });

  it("privacy: l'ospite esporta i suoi dati e cancella l'account; il titolare non può ancora", async () => {
    const exported = (await a.client.rpc("export_my_data")).data as { account: { email: string }; address_book: { page: string }[] };
    expect(exported.account.email).toBe(a.email);
    expect(exported.address_book.map((x) => x.page)).toEqual([showcaseSlug]);
    expect(JSON.stringify((await b.client.rpc("export_my_data")).data)).not.toContain(a.email);

    expect((await owner.client.rpc("delete_my_account")).data).toEqual({ status: "has_organizations" });
    expect((await a.client.rpc("delete_my_account")).data).toEqual({ status: "ok" });
    const gone = await adminClient().auth.admin.getUserById(a.id);
    expect(gone.data.user).toBeNull();
    expect((await adminClient().from("saved_profiles").select("*").eq("user_id", a.id)).data).toEqual([]);
  });
});
