import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { SITE_ROOT_SEGMENTS } from "@/lib/site/routes";

import { adminClient, anonClient, createOrganization, createTestUser, deleteTestUser, type TestUser } from "./helpers";

// Indirizzi corti (fase A, docs/PIANO-SITO.md): un indirizzo usato una volta non
// si riassegna mai, nemmeno dopo l'eliminazione della pagina; il vecchio porta
// al nuovo solo se la pagina è pubblicata. Due account: titolare ed estraneo.
describe("Indirizzi corti: storico permanente", () => {
  let owner: TestUser;
  let stranger: TestUser;
  let org: string;
  let otherOrg: string;
  let profile: string;
  const id = randomUUID().slice(0, 8);
  const first = `primo-${id}`;
  const second = `secondo-${id}`;
  const gone = `via-${id}`;

  const create = (user: TestUser, organization: string, slug: string) =>
    user.client.rpc("create_profile", { p_org: organization, p_template: "person", p_name: "Prova", p_slug: slug, p_language: "it" });

  beforeAll(async () => {
    owner = await createTestUser("corti-titolare");
    stranger = await createTestUser("corti-estraneo");
    org = await createOrganization(owner, "Org Corti");
    otherOrg = await createOrganization(stranger, "Org Estranea Corti");
    const res = await create(owner, org, first);
    if (res.error) throw res.error;
    profile = res.data as string;
  });

  afterAll(async () => {
    await adminClient().from("organizations").delete().in("id", [org, otherOrg]);
    await Promise.all([deleteTestUser(owner), deleteTestUser(stranger)]);
  });

  it("il vecchio indirizzo porta al nuovo solo da pubblicata, e nessuno lo riprende", async () => {
    expect((await owner.client.from("profiles").update({ slug: second }).eq("id", profile)).error).toBeNull();
    expect((await anonClient().rpc("get_public_screen", { p_slug: first })).data).toEqual({ status: "not_found" });

    await adminClient().from("profiles").update({ status: "published" }).eq("id", profile);
    expect((await anonClient().rpc("get_public_screen", { p_slug: first })).data).toEqual({ status: "moved", slug: second });

    expect((await anonClient().rpc("slug_check", { p_slug: first })).data).toBe("taken");
    const taken = await create(stranger, otherOrg, first);
    expect(taken.error?.code).toBe("23505");

    // La stessa pagina può tornare al suo indirizzo di prima.
    expect((await owner.client.from("profiles").update({ slug: first }).eq("id", profile)).error).toBeNull();
  });

  it("l'indirizzo di una pagina eliminata non si riassegna e non porta da nessuna parte", async () => {
    const res = await create(owner, org, gone);
    // Limite di pagine: l'organizzazione del test non ne ha (invito), quindi si crea.
    if (res.error) throw res.error;
    await adminClient().from("profiles").delete().eq("id", res.data as string);

    expect((await anonClient().rpc("get_public_screen", { p_slug: gone })).data).toEqual({ status: "not_found" });
    expect((await anonClient().rpc("slug_check", { p_slug: gone })).data).toBe("taken");
    expect((await create(stranger, otherOrg, gone)).error?.code).toBe("23505");
  });

  it("le lingue e le pagine del sito sono riservate (aviso-legal, fase 3; pagine inglesi alla radice, fase 4)", async () => {
    for (const slug of [
      "it", "es", "prezzi", "case-vacanza", "generatore-qr", "contatti", "aviso-legal",
      ...SITE_ROOT_SEGMENTS,
    ]) {
      const check = (await anonClient().rpc("slug_check", { p_slug: slug })).data;
      expect([slug, check]).toEqual([slug, slug.length < 3 ? "invalid" : "taken"]);
    }
  });

  it("nessun client legge lo storico di un'altra organizzazione", async () => {
    const { data } = await stranger.client.from("slug_history").select("old_slug").like("old_slug", `%-${id}`);
    expect(data ?? []).toEqual([]);
    const anon = await anonClient().from("slug_history").select("old_slug").limit(1);
    expect(anon.data ?? []).toEqual([]);
  });
});
