import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminClient, anonClient, createOrganization, createTestUser, deleteTestUser, type TestUser } from "./helpers";

// Menù (T4, R1): 4 stili, categorie delle sezioni (scelte o indovinate dal
// nome), menù pronti per tipo di locale e link a un menù già online.
// Un secondo account non cambia stile né riempie il menù del primo.
describe("RLS menù: stili, categorie, menù pronti, link", () => {
  let a: TestUser;
  let b: TestUser;
  let orgA: string;
  let orgB: string;
  let profileA: string;
  let menuA: string;
  const slugA = `mstyle-${randomUUID().slice(0, 8)}`;

  beforeAll(async () => {
    a = await createTestUser("mstyle-a");
    b = await createTestUser("mstyle-b");
    orgA = await createOrganization(a, "Org Stili A");
    orgB = await createOrganization(b, "Org Stili B");
    const created = await a.client.rpc("create_profile", { p_org: orgA, p_template: "restaurant", p_name: "Stili", p_slug: slugA, p_language: "it" });
    if (created.error) throw created.error;
    profileA = created.data as string;
    await a.client.from("profiles").update({ languages: ["it", "en"] }).eq("id", profileA);
    const screen = ((await a.client.from("screens").select("id").eq("profile_id", profileA).single()).data as { id: string }).id;
    const tile = await a.client.from("tiles").insert({ screen_id: screen, type: "menu", icon: "utensils", label: { it: "Menù" }, config: {} }).select("id").single();
    if (tile.error) throw tile.error;
    menuA = (tile.data as { id: string }).id;
  });

  afterAll(async () => {
    await adminClient().from("organizations").delete().in("id", [orgA, orgB].filter(Boolean));
    await deleteTestUser(a);
    await deleteTestUser(b);
  });

  it("categorie leggibili da tutti, in 5 lingue; riconosciute dal nome in ogni lingua", async () => {
    const { data } = await anonClient().from("menu_categories").select("key, names");
    expect(data!.length).toBeGreaterThan(15);
    for (const row of data!) expect(Object.keys(row.names).sort()).toEqual(["de", "en", "es", "it", "ru"]);
    const guess = async (name: Record<string, string>) => (await anonClient().rpc("guess_menu_category", { p_name: name })).data;
    expect(await guess({ it: "Pizze e focacce" })).toBe("pizza");
    expect(await guess({ es: "Postres caseros" })).toBe("desserts");
    expect(await guess({ ru: "Вина" })).toBe("wine");
    expect(await guess({ de: "Frühstück" })).toBe("breakfast");
    expect(await guess({ en: "Steak" })).toBe("meat");
    expect(await guess({ it: "Specialità" })).toBeNull();
  });

  it("solo il titolare cambia lo stile; i valori sono 4", async () => {
    expect((await a.client.from("menus").update({ style: "grid" }).eq("tile_id", menuA)).error).toBeNull();
    expect((await a.client.from("menus").update({ style: "fancy" }).eq("tile_id", menuA)).error).not.toBeNull();
    await b.client.from("menus").update({ style: "elegant" }).eq("tile_id", menuA);
    const row = await adminClient().from("menus").select("style").eq("tile_id", menuA).single();
    expect(row.data?.style).toBe("grid");
  });

  it("menù pronto: solo il titolare lo applica, nelle lingue della pagina e senza prezzi", async () => {
    const presets = await a.client.from("menu_presets").select("key");
    expect(presets.data!.map((p) => p.key)).toEqual(expect.arrayContaining(["italian", "pizzeria", "seafood_tapas", "cafe", "cocktail_bar"]));
    expect((await anonClient().from("menu_presets").select("key")).data ?? []).toHaveLength(0);

    expect((await b.client.rpc("apply_menu_preset", { p_tile: menuA, p_preset: "pizzeria" })).error).not.toBeNull();
    const res = await a.client.rpc("apply_menu_preset", { p_tile: menuA, p_preset: "pizzeria" });
    expect(res.error).toBeNull();
    expect(res.data).toBeGreaterThan(5);

    const sections = await a.client.from("menu_sections").select("name, category, menu_items(name, price_cents)").eq("tile_id", menuA).order("position");
    expect(sections.data![1].category).toBe("pizza");
    for (const s of sections.data!) {
      expect(Object.keys(s.name).sort()).toEqual(["en", "it"]);
      for (const i of s.menu_items as { name: Record<string, string>; price_cents: number | null }[]) {
        expect(i.price_cents).toBeNull();
        expect(Object.keys(i.name).sort()).toEqual(["en", "it"]);
      }
    }
  });

  it("il foglio può dare la categoria come chiave o come testo", async () => {
    const res = await a.client.rpc("replace_menu", {
      p_tile: menuA,
      p_menu: { sections: [{ name: { it: "Della casa" }, category: "Dolci", items: [] }, { name: { it: "Altro" }, category: "beer", items: [] }] },
    });
    expect(res.error).toBeNull();
    const rows = await a.client.from("menu_sections").select("category").eq("tile_id", menuA).order("position");
    expect(rows.data!.map((r) => r.category)).toEqual(["desserts", "beer"]);
  });

  it("la schermata riceve stile e disegno di ogni sezione, anche indovinato", async () => {
    await a.client.from("menu_sections").delete().eq("tile_id", menuA);
    await a.client.from("menu_sections").insert({ tile_id: menuA, name: { it: "Birre artigianali" }, position: 1 });
    await a.client.from("profiles").update({ status: "published" }).eq("id", profileA);
    const { data } = await anonClient().rpc("get_public_menu", { p_slug: slugA, p_tile: menuA });
    expect(data.style).toBe("grid");
    expect(data.sections[0].icon).toBe("beer");
  });
});
