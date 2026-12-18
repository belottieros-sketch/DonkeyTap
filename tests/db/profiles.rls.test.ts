import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminClient, anonClient, createTestUser, deleteTestUser, type TestUser } from "./helpers";

// T1: profili, schermate e icone. Test dei permessi con due account
// (CLAUDE.md, "Come lavorare" punto 3) e della funzione pubblica
// get_public_screen (C3: la schermata Ospiti diretti solo dal proprio token).
describe("RLS T1: profili, schermate, icone e schermata pubblica", () => {
  let a: TestUser;
  let b: TestUser;
  let orgA: string;
  let orgB: string;
  let profileA: string;
  let screenA: string;
  let directScreenA: string;
  let directToken: string;
  const slug = `prova-${randomUUID().slice(0, 8)}`;

  beforeAll(async () => {
    a = await createTestUser("a");
    b = await createTestUser("b");
    orgA = (await a.client.rpc("create_organization", { org_name: "Casa A" })).data as string;
    orgB = (await b.client.rpc("create_organization", { org_name: "Casa B" })).data as string;

    const profile = await a.client
      .from("profiles")
      .insert({
        organization_id: orgA,
        profile_type: "rental",
        category: "apartment",
        slug,
        name: { es: "Casa A" },
      })
      .select("id, status, verified, founder")
      .single();
    expect(profile.error).toBeNull();
    expect(profile.data).toMatchObject({ status: "draft", verified: false, founder: false });
    profileA = profile.data!.id;

    const screens = await a.client
      .from("screens")
      .insert([
        { profile_id: profileA, name: "Plataformas", audience: "default" },
        { profile_id: profileA, name: "Huéspedes directos", audience: "direct_guest" },
      ])
      .select("id, audience, access_token");
    expect(screens.error).toBeNull();
    screenA = screens.data!.find((s) => s.audience === "default")!.id;
    const direct = screens.data!.find((s) => s.audience === "direct_guest")!;
    directScreenA = direct.id;
    directToken = direct.access_token as string;
    expect(directToken).toMatch(/^[A-Za-z0-9_-]{32}$/);

    const tiles = await a.client.from("tiles").insert([
      { screen_id: screenA, type: "panel", icon: "key-round", label: { es: "Llegada" }, config: { body: { es: "Desde las 15:00" } } },
      { screen_id: directScreenA, type: "link", icon: "calendar-check", label: { es: "Reservar" }, config: { url: "https://example.com/reserva" } },
    ]);
    expect(tiles.error).toBeNull();
  });

  afterAll(async () => {
    await adminClient().from("organizations").delete().in("id", [orgA, orgB].filter(Boolean));
    await deleteTestUser(a);
    await deleteTestUser(b);
  });

  it("i visitatori non leggono le tabelle dei profili", async () => {
    const anon = anonClient();
    for (const table of ["profiles", "screens", "tiles", "slug_history"]) {
      const { data, error } = await anon.from(table).select("*").limit(1);
      // Nessun permesso: errore oppure nessuna riga, mai dati.
      expect(error !== null || data?.length === 0).toBe(true);
    }
  });

  it("la configurazione (tipi, temi, modelli) è leggibile da tutti", async () => {
    const { data } = await anonClient().from("themes").select("key");
    expect(data?.length).toBeGreaterThanOrEqual(6);
    const templates = await anonClient().from("templates").select("key");
    expect(templates.data?.map((t) => t.key).sort()).toEqual(["business", "municipality", "person", "rental", "restaurant"]);
  });

  it("B non legge la bozza, le schermate né le icone di A", async () => {
    expect((await b.client.from("profiles").select("id").eq("id", profileA)).data).toEqual([]);
    expect((await b.client.from("screens").select("id").eq("profile_id", profileA)).data).toEqual([]);
    expect((await b.client.from("tiles").select("id").eq("screen_id", screenA)).data).toEqual([]);
  });

  it("B non modifica né cancella i dati di A", async () => {
    await b.client.from("profiles").update({ name: { es: "Rubato" } }).eq("id", profileA);
    await b.client.from("profiles").delete().eq("id", profileA);
    await b.client.from("tiles").update({ label: { es: "Rubato" } }).eq("screen_id", screenA);
    await b.client.from("screens").delete().eq("id", screenA);

    const { data } = await adminClient().from("profiles").select("name").eq("id", profileA).single();
    expect(data?.name).toEqual({ es: "Casa A" });
    const tiles = await adminClient().from("tiles").select("label").eq("screen_id", screenA);
    expect(tiles.data).toEqual([{ label: { es: "Llegada" } }]);
    expect((await adminClient().from("screens").select("id").eq("id", screenA)).data).toHaveLength(1);
  });

  it("B non aggiunge profili, schermate o icone ad A", async () => {
    const profile = await b.client.from("profiles").insert({
      organization_id: orgA,
      profile_type: "person",
      slug: `intruso-${randomUUID().slice(0, 8)}`,
      name: { es: "Intruso" },
    });
    expect(profile.error).not.toBeNull();
    const screen = await b.client.from("screens").insert({ profile_id: profileA, name: "Intrusa", audience: "direct_guest" });
    expect(screen.error).not.toBeNull();
    const tile = await b.client.from("tiles").insert({
      screen_id: screenA, type: "link", icon: "globe", label: { es: "Spam" }, config: { url: "https://example.com" },
    });
    expect(tile.error).not.toBeNull();
  });

  it("il titolare non si dà da solo 'verificato' o 'fondatore'", async () => {
    const verified = await a.client.from("profiles").update({ verified: true }).eq("id", profileA);
    expect(verified.error).not.toBeNull();
    const founder = await a.client.from("profiles").update({ founder: true }).eq("id", profileA);
    expect(founder.error).not.toBeNull();
    const insert = await a.client.from("profiles").insert({
      organization_id: orgA, profile_type: "person", slug: `furbo-${randomUUID().slice(0, 8)}`,
      name: { es: "Furbo" }, verified: true,
    });
    expect(insert.error).not.toBeNull();
  });

  it("solo l'amministrazione sospende o riattiva un profilo", async () => {
    const suspend = await a.client.from("profiles").update({ status: "suspended" }).eq("id", profileA);
    expect(suspend.error).not.toBeNull();

    await adminClient().from("profiles").update({ status: "suspended" }).eq("id", profileA);
    const reactivate = await a.client.from("profiles").update({ status: "published" }).eq("id", profileA);
    expect(reactivate.error).not.toBeNull();
    await adminClient().from("profiles").update({ status: "draft" }).eq("id", profileA);
  });

  it("la schermata pubblica non mostra le bozze", async () => {
    const { data } = await anonClient().rpc("get_public_screen", { p_slug: slug });
    expect(data).toEqual({ status: "not_found" });
  });

  it("pubblicato: senza token solo la schermata Piattaforme (C3)", async () => {
    const publish = await a.client.from("profiles").update({ status: "published" }).eq("id", profileA);
    expect(publish.error).toBeNull();

    const { data } = await anonClient().rpc("get_public_screen", { p_slug: slug });
    expect(data.status).toBe("ok");
    expect(data.screen.id).toBe(screenA);
    expect(data.screen.noindex).toBe(true);
    expect(data.tiles.map((t: { label: { es: string } }) => t.label.es)).toEqual(["Llegada"]);
    // Nessun campo interno nella risposta pubblica.
    expect(JSON.stringify(data)).not.toContain(directToken);
    expect(data.profile).not.toHaveProperty("organization_id");
    expect(data.profile).not.toHaveProperty("id");
  });

  it("Ospiti diretti solo con il proprio token; un token sbagliato non apre nulla", async () => {
    const ok = await anonClient().rpc("get_public_screen", { p_slug: slug, p_token: directToken });
    expect(ok.data.screen.id).toBe(directScreenA);
    const wrong = await anonClient().rpc("get_public_screen", { p_slug: slug, p_token: "x".repeat(32) });
    expect(wrong.data).toEqual({ status: "not_found" });
    // Il token di un profilo non apre schermate di un altro profilo.
    const other = await anonClient().rpc("get_public_screen", { p_slug: "trattoria-del-molo", p_token: directToken });
    expect(other.data).toEqual({ status: "not_found" });
  });

  it("le icone nascoste non arrivano ai visitatori", async () => {
    await a.client.from("tiles").update({ visible: false }).eq("screen_id", screenA);
    const { data } = await anonClient().rpc("get_public_screen", { p_slug: slug });
    expect(data.tiles).toEqual([]);
    await a.client.from("tiles").update({ visible: true }).eq("screen_id", screenA);
  });

  it("il database rifiuta link non ammessi e più di 4 azioni nella barra (contatti, Salva, Condividi)", async () => {
    const bad = await a.client.from("tiles").insert({
      screen_id: screenA, type: "link", icon: "globe", label: { es: "X" }, config: { url: "javascript:alert(1)" },
    });
    expect(bad.error).not.toBeNull();
    const http = await a.client.from("tiles").insert({
      screen_id: screenA, type: "link", icon: "globe", label: { es: "X" }, config: { url: "http://example.com" },
    });
    expect(http.error).not.toBeNull();

    const bar = (n: number) => ({
      screen_id: screenA, type: "contact", icon: "phone", label: { es: `T${n}` },
      config: { kind: "phone", value: "+34600000009" }, in_action_bar: true,
    });
    // Di partenza Salva e Condividi sono accesi: restano 2 posti per i contatti.
    expect((await a.client.from("tiles").insert([bar(1), bar(2)])).error).toBeNull();
    expect((await a.client.from("tiles").insert(bar(3))).error).not.toBeNull();
    // Il titolare toglie Condividi: c'è posto per un terzo contatto.
    expect((await a.client.from("profiles").update({ bar_share: false }).eq("id", profileA)).error).toBeNull();
    expect((await a.client.from("tiles").insert(bar(3))).error).toBeNull();
    // Riaccendere Condividi supererebbe le 4 azioni.
    expect((await a.client.from("profiles").update({ bar_share: true }).eq("id", profileA)).error).not.toBeNull();
    const { data } = await anonClient().rpc("get_public_screen", { p_slug: slug });
    expect(data.profile.bar).toEqual({ save: true, share: false });
    await a.client.from("tiles").delete().eq("screen_id", screenA).eq("in_action_bar", true);
    expect((await a.client.from("profiles").update({ bar_share: true }).eq("id", profileA)).error).toBeNull();
  });

  it("cambiato lo slug, il vecchio indirizzo porta al nuovo e B non lo riprende", async () => {
    const newSlug = `${slug}-nuovo`;
    expect((await a.client.from("profiles").update({ slug: newSlug }).eq("id", profileA)).error).toBeNull();
    const moved = await anonClient().rpc("get_public_screen", { p_slug: slug });
    expect(moved.data).toEqual({ status: "moved", slug: newSlug });

    const steal = await b.client.from("profiles").insert({
      organization_id: orgB, profile_type: "person", slug, name: { es: "B" },
    });
    expect(steal.error).not.toBeNull();
  });
});
