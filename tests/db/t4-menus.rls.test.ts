import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminClient, anonClient, createOrganization, createTestUser, deleteTestUser, type TestUser } from "./helpers";

// T4: menù con allergeni (R1, R2). L'icona `menu` porta con sé il suo menù;
// solo chi modifica il profilo legge e cambia sezioni e piatti; i visitatori
// leggono il menù solo dei profili pubblicati, tramite get_public_menu.
describe("RLS T4: menù, sezioni, piatti e allergeni", () => {
  let a: TestUser;
  let b: TestUser;
  let orgA: string;
  let orgB: string;
  let profileA: string;
  let profileB: string;
  let menuA: string;
  let menuB: string;
  const slugA = `menu-a-${randomUUID().slice(0, 8)}`;

  const newProfile = async (user: TestUser, org: string, slug: string) => {
    const res = await user.client.rpc("create_profile", { p_org: org, p_template: "restaurant", p_name: "Prova menù", p_slug: slug, p_language: "it" });
    if (res.error) throw res.error;
    return res.data as string;
  };
  const addMenu = async (user: TestUser, profile: string) => {
    const screen = ((await user.client.from("screens").select("id").eq("profile_id", profile).single()).data as { id: string }).id;
    const res = await user.client
      .from("tiles")
      .insert({ screen_id: screen, type: "menu", icon: "utensils", label: { it: "Menù", en: "Menu" }, config: {} })
      .select("id")
      .single();
    if (res.error) throw res.error;
    return (res.data as { id: string }).id;
  };
  const menu = {
    sections: [
      {
        name: { it: "Antipasti", en: "Starters" },
        items: [
          { name: { it: "Bruschetta", en: "Bruschetta" }, description: { it: "Pane e pomodoro" }, price_cents: 650, allergens: [1], available: true },
          { name: { it: "Calamari fritti" }, price_cents: 1200, allergens: [1, 14], available: false },
        ],
      },
      { name: { it: "Dolci" }, items: [{ name: { it: "Tiramisù" }, price_cents: 550, allergens: [3, 7] }] },
    ],
  };

  beforeAll(async () => {
    a = await createTestUser("menu-a");
    b = await createTestUser("menu-b");
    orgA = await createOrganization(a, "Org Menù A");
    orgB = await createOrganization(b, "Org Menù B");
    profileA = await newProfile(a, orgA, slugA);
    profileB = await newProfile(b, orgB, `menu-b-${randomUUID().slice(0, 8)}`);
    menuA = await addMenu(a, profileA);
    menuB = await addMenu(b, profileB);
  });

  afterAll(async () => {
    await adminClient().from("organizations").delete().in("id", [orgA, orgB].filter(Boolean));
    await deleteTestUser(a);
    await deleteTestUser(b);
  });

  it("i 14 allergeni UE si leggono da tutti, nelle 5 lingue (R2)", async () => {
    const { data, error } = await anonClient().from("allergens").select("number, names").order("number");
    expect(error).toBeNull();
    expect(data).toHaveLength(14);
    for (const row of data!) expect(Object.keys(row.names).sort()).toEqual(["de", "en", "es", "it", "ru"]);
  });

  it("l'icona menù crea il suo menù e accetta solo una configurazione vuota o un link https", async () => {
    const own = await a.client.from("menus").select("tile_id").eq("tile_id", menuA);
    expect(own.data).toHaveLength(1);
    const screen = ((await a.client.from("screens").select("id").eq("profile_id", profileA).single()).data as { id: string }).id;
    const bad = await a.client.from("tiles").insert({ screen_id: screen, type: "menu", icon: "utensils", label: { it: "X" }, config: { url: "http://x.it" } });
    expect(bad.error).not.toBeNull();
    const extra = await a.client.from("tiles").insert({ screen_id: screen, type: "menu", icon: "utensils", label: { it: "X" }, config: { url: "https://x.it", pdf: "a" } });
    expect(extra.error).not.toBeNull();
  });

  it("il titolare importa il menù dal foglio (replace_menu); reimportando sostituisce tutto", async () => {
    const first = await a.client.rpc("replace_menu", { p_tile: menuA, p_menu: menu });
    expect(first.error).toBeNull();
    expect(first.data).toBe(3);
    const again = await a.client.rpc("replace_menu", { p_tile: menuA, p_menu: menu });
    expect(again.data).toBe(3);
    const sections = await a.client.from("menu_sections").select("id").eq("tile_id", menuA);
    expect(sections.data).toHaveLength(2);
  });

  it("un secondo account non legge né modifica il menù del primo", async () => {
    expect((await b.client.from("menus").select("tile_id").eq("tile_id", menuA)).data).toEqual([]);
    expect((await b.client.from("menu_sections").select("id").eq("tile_id", menuA)).data).toEqual([]);
    expect((await b.client.from("menu_items").select("id")).data?.length ?? 0).toBe(0);
    const replace = await b.client.rpc("replace_menu", { p_tile: menuA, p_menu: { sections: [] } });
    expect(replace.error).not.toBeNull();
    const section = await b.client.from("menu_sections").insert({ tile_id: menuA, name: { it: "Rubata" } });
    expect(section.error).not.toBeNull();
    const own = (await a.client.from("menu_sections").select("id").eq("tile_id", menuA)).data!;
    const item = await b.client.from("menu_items").insert({ section_id: own[0].id, name: { it: "Intruso" } });
    expect(item.error).not.toBeNull();
    const upd = await b.client.from("menu_items").update({ price_cents: 1 }).eq("section_id", own[0].id).select("id");
    expect(upd.data ?? []).toEqual([]);
    const preview = await b.client.rpc("get_preview_menu", { p_profile: profileA, p_tile: menuA });
    expect(preview.data).toMatchObject({ status: "not_found" });
    // Il menù di B non si mescola con il profilo di A.
    const cross = await a.client.rpc("get_preview_menu", { p_profile: profileA, p_tile: menuB });
    expect(cross.data).toMatchObject({ status: "not_found" });
  });

  it("solo i 14 allergeni, prezzi non negativi, file nella cartella del proprio profilo", async () => {
    const section = (await a.client.from("menu_sections").select("id").eq("tile_id", menuA).limit(1).single()).data!;
    expect((await a.client.from("menu_items").insert({ section_id: section.id, name: { it: "X" }, allergens: [15] })).error).not.toBeNull();
    expect((await a.client.from("menu_items").insert({ section_id: section.id, name: { it: "X" }, price_cents: -1 })).error).not.toBeNull();
    const foreign = await a.client
      .from("menu_items")
      .insert({ section_id: section.id, name: { it: "X" }, photo_path: `${profileB}/piatto-1.webp` });
    expect(foreign.error).not.toBeNull();
    const ok = await a.client
      .from("menu_items")
      .insert({ section_id: section.id, name: { it: "Con foto" }, photo_path: `${profileA}/piatto-1.webp` })
      .select("id")
      .single();
    expect(ok.error).toBeNull();
  });

  it("i visitatori vedono il menù solo quando la pagina è pubblicata", async () => {
    const draft = await anonClient().rpc("get_public_menu", { p_slug: slugA, p_tile: menuA });
    expect(draft.data).toMatchObject({ status: "not_found" });
    await a.client.from("profiles").update({ status: "published" }).eq("id", profileA);
    const pub = await anonClient().rpc("get_public_menu", { p_slug: slugA, p_tile: menuA });
    expect(pub.data).toMatchObject({ status: "ok", currency: "EUR" });
    const sections = (pub.data as { sections: { name: Record<string, string>; items: { name: Record<string, string>; price_cents: number; allergens: number[]; available: boolean }[] }[] }).sections;
    expect(sections.map((s) => s.name.it)).toEqual(["Antipasti", "Dolci"]);
    expect(sections[0].items.find((i) => i.name.it === "Calamari fritti")).toMatchObject({ price_cents: 1200, allergens: [1, 14], available: false });
    // Un'icona di un altro profilo con lo slug di A non passa.
    const wrong = await anonClient().rpc("get_public_menu", { p_slug: slugA, p_tile: menuB });
    expect(wrong.data).toMatchObject({ status: "not_found" });
    // I visitatori non leggono le tabelle.
    expect((await anonClient().from("menu_items").select("id")).error).not.toBeNull();
  });

  it("il QR può aprire direttamente il menù", async () => {
    const qr = await a.client.from("qr_codes").insert({ profile_id: profileA, name: "Tavoli", tile_id: menuA }).select("code").single();
    expect(qr.error).toBeNull();
    const scan = await anonClient().rpc("scan_qr", { p_code: qr.data!.code, p_count: false });
    expect(scan.data).toMatchObject({ status: "ok", slug: slugA, tile: menuA });
  });
});
