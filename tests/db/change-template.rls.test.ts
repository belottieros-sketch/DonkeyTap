import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminClient, anonClient, createOrganization, createTestUser, deleteTestUser, type TestUser } from "./helpers";

// Cambio del tipo di pagina (docs/PIANO-TIPO.md): solo il titolare; le icone
// restano; Casa vacanza aggiunge la guida (nascosta) una volta sola; la
// categoria si azzera. Con tre account: titolare, collaboratore, estraneo.
describe("RLS cambio del tipo di pagina", () => {
  let owner: TestUser;
  let editor: TestUser;
  let stranger: TestUser;
  let org: string;
  let other: string;
  let profile: string;
  const slug = `tipo-${randomUUID().slice(0, 8)}`;

  const change = (user: TestUser, template: string) =>
    user.client.rpc("change_profile_template", { p_profile: profile, p_template: template });
  const row = async () =>
    (await adminClient().from("profiles").select("profile_type, template, category, slug").eq("id", profile).single()).data!;
  const tiles = async () =>
    (await adminClient().from("tiles").select("icon, visible, screens!inner(profile_id)").eq("screens.profile_id", profile)).data ?? [];

  beforeAll(async () => {
    owner = await createTestUser("tipo-titolare");
    editor = await createTestUser("tipo-collaboratore");
    stranger = await createTestUser("tipo-estraneo");
    org = await createOrganization(owner, "Org Tipo");
    other = await createOrganization(stranger, "Org Estranea");
    await adminClient().from("organization_members").insert({ organization_id: org, user_id: editor.id, role: "editor" });
    const res = await owner.client.rpc("create_profile", { p_org: org, p_template: "person", p_name: "Mario", p_slug: slug, p_language: "it" });
    if (res.error) throw res.error;
    profile = res.data as string;
    const { data: scr } = await adminClient().from("screens").select("id").eq("profile_id", profile).single();
    await adminClient().from("tiles").insert({
      screen_id: scr!.id, type: "contact", label: { it: "Chiama" }, icon: "phone",
      config: { kind: "phone", value: "+34600000000" }, position: 0, visible: true,
    });
  });

  afterAll(async () => {
    await adminClient().from("organizations").delete().in("id", [org, other].filter(Boolean));
    await Promise.all([owner, editor, stranger].map(deleteTestUser));
  });

  it("collaboratore, estraneo e visitatore non cambiano il tipo", async () => {
    expect((await change(editor, "restaurant")).error?.code).toBe("42501");
    expect((await change(stranger, "restaurant")).error?.code).toBe("42501");
    expect((await anonClient().rpc("change_profile_template", { p_profile: profile, p_template: "restaurant" })).error).not.toBeNull();
    expect((await row()).template).toBe("person");
  });

  it("il titolare passa a Ristorante: icone e indirizzo restano, categoria azzerata", async () => {
    const { data: cat } = await adminClient().from("categories").select("key").eq("profile_type", "person").limit(1).maybeSingle();
    if (cat) await adminClient().from("profiles").update({ category: cat.key }).eq("id", profile);
    expect((await change(owner, "restaurant")).error).toBeNull();
    expect(await row()).toEqual({ profile_type: "restaurant", template: "restaurant", category: null, slug });
    expect((await tiles()).map((t) => t.icon)).toEqual(["phone"]);
    expect((await change(owner, "nessuno")).error?.code).toBe("23514");
  });

  it("Casa vacanza aggiunge la guida nascosta una volta sola", async () => {
    expect((await change(owner, "rental")).error).toBeNull();
    const first = await tiles();
    expect(first.length).toBeGreaterThan(1);
    expect(first.filter((t) => t.icon !== "phone").every((t) => t.visible === false)).toBe(true);
    expect((await change(owner, "business")).error).toBeNull();
    expect((await change(owner, "rental")).error).toBeNull();
    expect((await tiles()).length).toBe(first.length);
  });
});
