import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminClient, anonClient, createOrganization, createTestUser, deleteTestUser, type TestUser } from "./helpers";

// T7 (L1–L5, L12): cartelle, icone in evidenza, contenuti incorporati, avvisi,
// codice su una sola icona, icone programmate, limite delle importazioni.
// Due account: il secondo non mette codici né icone nella pagina del primo.
describe("RLS T7: passaggio da Linktree", () => {
  let a: TestUser;
  let b: TestUser;
  let orgA: string;
  let orgB: string;
  let profileA: string;
  let screenA: string;
  let folder: string;
  let child: string;
  let secret: string;
  let scheduled: string;
  const slugA = `t7-${randomUUID().slice(0, 8)}`;

  type Tile = {
    id: string;
    type: string;
    config: Record<string, unknown>;
    parent_id: string | null;
    highlight: string | null;
    content_warning: string | null;
    pin: boolean;
    in_action_bar: boolean;
  };
  const publicScreen = async () =>
    (await anonClient().rpc("get_public_screen", { p_slug: slugA })).data as {
      profile: { content_warning: string | null };
      screen: { noindex: boolean };
      tiles: Tile[];
    };
  const insert = async (user: TestUser, row: Record<string, unknown>) =>
    user.client.from("tiles").insert({ screen_id: screenA, label: { it: "Icona" }, icon: "star", ...row }).select("id").single();

  beforeAll(async () => {
    a = await createTestUser("t7-a");
    b = await createTestUser("t7-b");
    orgA = await createOrganization(a, "Org T7 A");
    orgB = await createOrganization(b, "Org T7 B");
    const res = await a.client.rpc("create_profile", { p_org: orgA, p_template: "person", p_name: "Persona T7", p_slug: slugA, p_language: "it" });
    if (res.error) throw res.error;
    profileA = res.data as string;
    screenA = ((await a.client.from("screens").select("id").eq("profile_id", profileA).single()).data as { id: string }).id;
    await a.client.from("profiles").update({ status: "published" }).eq("id", profileA);
  });

  afterAll(async () => {
    await adminClient().from("organizations").delete().in("id", [orgA, orgB].filter(Boolean));
    await deleteTestUser(a);
    await deleteTestUser(b);
  });

  it("L1: cartelle di un solo livello, al massimo 12 icone, niente barra dentro", async () => {
    const f = await insert(a, { type: "folder", config: {}, icon: "folder" });
    if (f.error) throw f.error;
    folder = f.data.id as string;
    const c = await insert(a, { type: "link", config: { url: "https://example.com/a" }, parent_id: folder });
    if (c.error) throw c.error;
    child = c.data.id as string;

    expect((await insert(a, { type: "folder", config: {}, parent_id: folder })).error).not.toBeNull();
    expect((await insert(a, { type: "link", config: { url: "https://example.com/x" }, parent_id: child })).error).not.toBeNull();
    expect((await insert(a, { type: "folder", config: { url: "x" } })).error).not.toBeNull();
    expect(
      (await insert(a, { type: "contact", config: { kind: "phone", value: "+34600000009" }, parent_id: folder, in_action_bar: true })).error,
    ).not.toBeNull();
    for (let i = 0; i < 11; i++) {
      expect((await insert(a, { type: "link", config: { url: `https://example.com/${i}` }, parent_id: folder })).error).toBeNull();
    }
    expect((await insert(a, { type: "link", config: { url: "https://example.com/13" }, parent_id: folder })).error).not.toBeNull();
    // Una cartella con icone non cambia tipo.
    expect((await a.client.from("tiles").update({ type: "link", config: { url: "https://example.com" } }).eq("id", folder)).error).not.toBeNull();

    const screen = await publicScreen();
    expect(screen.tiles.filter((t) => t.parent_id === folder)).toHaveLength(12);
    // Cartella nascosta: anche le sue icone spariscono dalla pagina pubblica.
    await a.client.from("tiles").update({ visible: false }).eq("id", folder);
    expect((await publicScreen()).tiles.some((t) => t.parent_id === folder)).toBe(false);
    await a.client.from("tiles").update({ visible: true }).eq("id", folder);
  });

  it("L2: al massimo 2 icone in evidenza; le grandi non stanno nelle cartelle", async () => {
    expect((await a.client.from("tiles").update({ highlight: "large" }).eq("id", child)).error).not.toBeNull();
    expect((await a.client.from("tiles").update({ highlight: "pulse" }).eq("id", child)).error).toBeNull();
    expect((await a.client.from("tiles").update({ highlight: "large" }).eq("id", folder)).error).toBeNull();
    const third = await insert(a, { type: "link", config: { url: "https://example.com/hl" }, highlight: "pulse" });
    expect(third.error).not.toBeNull();
    expect((await a.client.from("tiles").update({ highlight: "glow" }).eq("id", child)).error).not.toBeNull();
    const tile = (await publicScreen()).tiles.find((t) => t.id === folder);
    expect(tile?.highlight).toBe("large");
  });

  it("L3: video e musica solo dai domini del servizio scelto", async () => {
    const ok = [
      { provider: "youtube", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" },
      { provider: "youtube", url: "https://youtu.be/dQw4w9WgXcQ" },
      { provider: "vimeo", url: "https://vimeo.com/76979871" },
      { provider: "spotify", url: "https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC" },
      { provider: "soundcloud", url: "https://soundcloud.com/artista/brano" },
      { provider: "tiktok", url: "https://www.tiktok.com/@nome/video/7234567890123456789" },
      { provider: "calendly", url: "https://calendly.com/nome/30min" },
    ];
    for (const config of ok) expect((await insert(a, { type: "embed", config })).error, config.url).toBeNull();
    const bad = [
      { provider: "youtube", url: "https://evil.com/watch?v=dQw4w9WgXcQ" },
      { provider: "youtube", url: "http://www.youtube.com/watch?v=dQw4w9WgXcQ" },
      { provider: "spotify", url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" },
      { provider: "calendly", url: "https://calendly.com/a\"><script>" },
      { provider: "myspace", url: "https://myspace.com/x" },
      { provider: "vimeo", url: "https://vimeo.com/1", extra: true },
    ];
    for (const config of bad) expect((await insert(a, { type: "embed", config })).error, config.url).not.toBeNull();
  });

  it("L4: avvisi sulla pagina e sull'icona; le pagine per adulti non si indicizzano", async () => {
    expect((await a.client.from("profiles").update({ content_warning: "violent" }).eq("id", profileA)).error).not.toBeNull();
    expect((await a.client.from("profiles").update({ content_warning: "adult" }).eq("id", profileA)).error).toBeNull();
    expect((await a.client.from("tiles").update({ content_warning: "sensitive" }).eq("id", child)).error).toBeNull();
    const screen = await publicScreen();
    expect(screen.profile.content_warning).toBe("adult");
    expect(screen.screen.noindex).toBe(true);
    expect(screen.tiles.find((t) => t.id === child)?.content_warning).toBe("sensitive");
    await a.client.from("profiles").update({ content_warning: null }).eq("id", profileA);
  });

  it("L4: codice su una sola icona; il secondo account non lo mette né lo toglie", async () => {
    const s = await insert(a, { type: "link", config: { url: "https://example.com/segreto" } });
    if (s.error) throw s.error;
    secret = s.data.id as string;
    expect((await a.client.rpc("set_tile_pin", { p_tile: secret, p_pin: "ab" })).error).not.toBeNull();
    expect((await b.client.rpc("set_tile_pin", { p_tile: secret, p_pin: "Rosa2027" })).error).not.toBeNull();
    expect((await a.client.rpc("set_tile_pin", { p_tile: secret, p_pin: "Rosa2027" })).error).toBeNull();

    // Nessun client legge l'hash; il secondo account non vede quali icone hanno il codice.
    expect((await a.client.from("tile_pins").select("*")).data ?? []).toHaveLength(0);
    expect((await b.client.rpc("profile_tile_pins", { p_profile: profileA })).data ?? []).toHaveLength(0);
    expect((await a.client.rpc("profile_tile_pins", { p_profile: profileA })).data).toEqual([secret]);

    const tile = (await publicScreen()).tiles.find((t) => t.id === secret);
    expect(tile).toMatchObject({ pin: true, config: {} });
    expect(JSON.stringify(await publicScreen())).not.toContain("example.com/segreto");

    const reveal = async (pin: string, client = "198.51.100.4") =>
      (await anonClient().rpc("reveal_tile", { p_slug: slugA, p_tile: secret, p_pin: pin, p_client: client })).data as {
        status: string;
        config?: { url: string };
        left?: number;
      };
    expect(await reveal("Sbagliato1")).toMatchObject({ status: "wrong", left: 4 });
    // Maiuscole e minuscole non contano.
    expect(await reveal("rosa2027")).toEqual({ status: "ok", config: { url: "https://example.com/segreto" } });
    for (let i = 0; i < 5; i++) await reveal("Sbagliato1", "198.51.100.9");
    expect((await reveal("Rosa2027", "198.51.100.9")).status).toBe("wait");

    // Un'icona con il codice non va nella barra in basso.
    const phone = await insert(a, { type: "contact", config: { kind: "phone", value: "+34600000008" } });
    await a.client.rpc("set_tile_pin", { p_tile: phone.data!.id, p_pin: "1234" });
    expect((await a.client.from("tiles").update({ in_action_bar: true }).eq("id", phone.data!.id)).error).not.toBeNull();

    // L'anteprima dell'editor mostra tutto.
    const preview = (await a.client.rpc("get_preview_screen", { p_profile: profileA })).data as { tiles: Tile[] };
    expect(preview.tiles.find((t) => t.id === secret)?.config).toEqual({ url: "https://example.com/segreto" });
  });

  it("L5: le date valgono solo con il modulo Icone programmate", async () => {
    const past = new Date(Date.now() - 3600_000).toISOString();
    const future = new Date(Date.now() + 3600_000).toISOString();
    expect((await insert(a, { type: "link", config: { url: "https://example.com/r" }, show_from: future, show_until: past })).error).not.toBeNull();
    const s = await insert(a, { type: "link", config: { url: "https://example.com/domani" }, show_from: future });
    if (s.error) throw s.error;
    scheduled = s.data.id as string;

    // Senza modulo le date non contano: l'icona si vede.
    expect((await publicScreen()).tiles.some((t) => t.id === scheduled)).toBe(true);
    const ent = await adminClient().from("entitlements").insert({ profile_id: profileA, module_key: "scheduled_tiles", origin: "admin" });
    if (ent.error) throw ent.error;
    expect((await publicScreen()).tiles.some((t) => t.id === scheduled)).toBe(false);
    await a.client.from("tiles").update({ show_from: past, show_until: future }).eq("id", scheduled);
    expect((await publicScreen()).tiles.some((t) => t.id === scheduled)).toBe(true);
    await a.client.from("tiles").update({ show_from: null, show_until: past }).eq("id", scheduled);
    expect((await publicScreen()).tiles.some((t) => t.id === scheduled)).toBe(false);
    // L'anteprima le mostra sempre, con le date.
    const preview = (await a.client.rpc("get_preview_screen", { p_profile: profileA })).data as { tiles: (Tile & { show_until: string })[] };
    expect(preview.tiles.find((t) => t.id === scheduled)?.show_until).toBeTruthy();
  });

  it("il secondo account non aggiunge icone né cartelle nella pagina del primo", async () => {
    expect((await insert(b, { type: "link", config: { url: "https://example.com/b" }, parent_id: folder })).error).not.toBeNull();
    const upd = await b.client.from("tiles").update({ highlight: null, content_warning: "adult" }).eq("id", child).select("id");
    expect(upd.data ?? []).toHaveLength(0);
  });

  it("L12: al massimo 20 importazioni all'ora per utente; i visitatori non ne fanno", async () => {
    expect((await anonClient().rpc("note_import_attempt")).error).not.toBeNull();
    for (let i = 0; i < 20; i++) expect((await b.client.rpc("note_import_attempt")).data).toBe(true);
    expect((await b.client.rpc("note_import_attempt")).data).toBe(false);
    expect((await a.client.rpc("note_import_attempt")).data).toBe(true);
    expect((await b.client.from("import_attempts").select("*")).data ?? []).toHaveLength(0);
  });
});
