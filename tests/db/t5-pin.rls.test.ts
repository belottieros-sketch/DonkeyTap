import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminClient, anonClient, createOrganization, createTestUser, deleteTestUser, type TestUser } from "./helpers";

// T5 (C1, C2, C4): codici d'accesso protetti dal PIN, QR Wi-Fi automatico,
// guida pronta nel modello "Casa vacanza". Due account: il secondo non legge
// né cambia il PIN, i codici o i QR del primo.
describe("RLS T5: PIN, codici e QR Wi-Fi", () => {
  let a: TestUser;
  let b: TestUser;
  let orgA: string;
  let orgB: string;
  let profileA: string;
  let screenA: string;
  let wifiA: string;
  let panelA: string;
  const slugA = `casa-pin-${randomUUID().slice(0, 8)}`;
  const PASSWORD = "Segreta-Wifi-2027";
  const CODE = "KEYBOX-4821";

  const publicScreen = async () => (await anonClient().rpc("get_public_screen", { p_slug: slugA })).data as {
    screen: { pin: boolean; locked: boolean };
    tiles: { id: string; type: string; config: Record<string, unknown> }[];
  };
  const reveal = async (pin: string, client = "203.0.113.7") =>
    (await anonClient().rpc("reveal_codes", { p_slug: slugA, p_pin: pin, p_client: client })).data as {
      status: string;
      left?: number;
      secrets?: Record<string, { password?: string; blocks?: Record<string, string[]> }>;
    };

  beforeAll(async () => {
    a = await createTestUser("pin-a");
    b = await createTestUser("pin-b");
    orgA = await createOrganization(a, "Org PIN A");
    orgB = await createOrganization(b, "Org PIN B");
    const res = await a.client.rpc("create_profile", { p_org: orgA, p_template: "rental", p_name: "Casa PIN", p_slug: slugA, p_language: "it" });
    if (res.error) throw res.error;
    profileA = res.data as string;
    screenA = ((await a.client.from("screens").select("id").eq("profile_id", profileA).single()).data as { id: string }).id;
  });

  afterAll(async () => {
    await adminClient().from("organizations").delete().in("id", [orgA, orgB].filter(Boolean));
    await deleteTestUser(a);
    await deleteTestUser(b);
  });

  it("C1: la casa nasce con la guida pronta, nascosta e nella sola lingua scelta", async () => {
    const { data } = await a.client.from("tiles").select("id, icon, label, config, visible").eq("screen_id", screenA).order("position");
    const tiles = data ?? [];
    expect(tiles.map((t) => t.icon)).toEqual(["key-round", "log-out", "scroll-text", "washing-machine", "siren", "compass"]);
    expect(tiles.every((t) => t.visible === false)).toBe(true);
    expect(tiles[0].label).toEqual({ it: "Arrivo" });
    expect(JSON.stringify(tiles.map((t) => t.config))).not.toMatch(/"(es|en|de|ru)":/);
    expect(JSON.stringify(tiles[4].config)).toContain('"112"');
    panelA = tiles[0].id as string;
  });

  it("C4: il blocco Codice si salva solo valido", async () => {
    const good = { blocks: [{ type: "code", items: [{ label: { it: "Cassetta delle chiavi" }, value: CODE }] }] };
    expect((await a.client.from("tiles").update({ config: good, visible: true }).eq("id", panelA)).error).toBeNull();
    for (const items of [[], [{ label: { it: "x" }, value: "" }], [{ label: { it: "x" }, value: "a\nb" }], [{ label: {}, value: "1" }]]) {
      const { error } = await a.client.from("tiles").update({ config: { blocks: [{ type: "code", items }] } }).eq("id", panelA);
      expect(error, JSON.stringify(items)).not.toBeNull();
    }
  });

  it("C2: la prima icona Wi-Fi crea il QR Wi-Fi, sempre acceso e che apre il Wi-Fi", async () => {
    const tile = await a.client
      .from("tiles")
      .insert({ screen_id: screenA, type: "wifi", icon: "wifi", label: { it: "Wi-Fi" }, config: { ssid: "CasaPin", password: PASSWORD, security: "WPA" } })
      .select("id")
      .single();
    if (tile.error) throw tile.error;
    wifiA = (tile.data as { id: string }).id;
    const { data: qrs } = await a.client.from("qr_codes").select("id, code, tile_id, is_wifi, active").eq("profile_id", profileA).eq("is_wifi", true);
    expect(qrs).toHaveLength(1);
    expect(qrs?.[0]).toMatchObject({ tile_id: wifiA, active: true });
    const scan = (await anonClient().rpc("scan_qr", { p_code: qrs?.[0].code, p_count: false })).data as { tile: string | null };
    expect(scan.tile).toBe(wifiA);

    // Non si spegne e non si apre una scheda diversa dal Wi-Fi.
    await a.client.from("qr_codes").update({ active: false }).eq("id", qrs?.[0].id);
    await a.client.from("qr_codes").update({ tile_id: panelA }).eq("id", qrs?.[0].id);
    const after = await adminClient().from("qr_codes").select("active, tile_id").eq("id", qrs?.[0].id).single();
    expect(after.data).toEqual({ active: true, tile_id: wifiA });
    // Un utente non crea QR Wi-Fi da sé.
    expect((await a.client.from("qr_codes").insert({ profile_id: profileA, is_wifi: true })).error).not.toBeNull();
  });

  it("C2: tolto il Wi-Fi il QR apre la pagina; con un Wi-Fi nuovo, lo stesso codice punta a quello", async () => {
    const before = (await a.client.from("qr_codes").select("code").eq("profile_id", profileA).eq("is_wifi", true).single()).data as { code: string };
    await a.client.from("tiles").delete().eq("id", wifiA);
    let qr = (await a.client.from("qr_codes").select("code, tile_id").eq("profile_id", profileA).eq("is_wifi", true).single()).data;
    expect(qr).toEqual({ code: before.code, tile_id: null });
    const tile = await a.client
      .from("tiles")
      .insert({ screen_id: screenA, type: "wifi", icon: "wifi", label: { it: "Wi-Fi" }, config: { ssid: "CasaPin", password: PASSWORD, security: "WPA" } })
      .select("id")
      .single();
    wifiA = (tile.data as { id: string }).id;
    qr = (await a.client.from("qr_codes").select("code, tile_id").eq("profile_id", profileA).eq("is_wifi", true).single()).data;
    expect(qr).toEqual({ code: before.code, tile_id: wifiA });
  });

  it("C4: senza PIN password e codici sono pubblici; con il PIN spariscono dalla pagina", async () => {
    await a.client.from("profiles").update({ status: "published" }).eq("id", profileA);
    let screen = await publicScreen();
    expect(screen.screen).toMatchObject({ pin: false, locked: false });
    expect(JSON.stringify(screen.tiles)).toContain(PASSWORD);

    expect((await a.client.rpc("set_profile_pin", { p_profile: profileA, p_pin: "12" })).error).not.toBeNull();
    expect((await a.client.rpc("set_profile_pin", { p_profile: profileA, p_pin: "4821" })).error).toBeNull();
    expect((await a.client.rpc("profile_has_pin", { p_profile: profileA })).data).toBe(true);

    screen = await publicScreen();
    expect(screen.screen).toMatchObject({ pin: true, locked: true });
    const text = JSON.stringify(screen.tiles);
    expect(text).not.toContain(PASSWORD);
    expect(text).not.toContain(CODE);
    expect(text).toContain("Cassetta delle chiavi");

    // L'anteprima dell'editor mostra tutto a chi modifica la pagina.
    const preview = JSON.stringify((await a.client.rpc("get_preview_screen", { p_profile: profileA })).data);
    expect(preview).toContain(PASSWORD);
    expect(preview).toContain(CODE);
  });

  it("C4: il PIN giusto sblocca, quello sbagliato no; dopo 5 errori dalla stessa rete si aspetta", async () => {
    expect(await reveal("0000")).toMatchObject({ status: "wrong", left: 4 });
    const ok = await reveal("4821");
    expect(ok.status).toBe("ok");
    expect(ok.secrets?.[wifiA]?.password).toBe(PASSWORD);
    expect(ok.secrets?.[panelA]?.blocks?.["0"]).toEqual([CODE]);

    for (let i = 0; i < 5; i++) await reveal("1111", "198.51.100.9");
    expect((await reveal("4821", "198.51.100.9")).status).toBe("wait");
    // Un'altra rete (l'ospite vero) continua a entrare.
    expect((await reveal("4821", "192.0.2.44")).status).toBe("ok");
  });

  it("un secondo account non legge né cambia PIN, tentativi e QR del primo", async () => {
    expect((await b.client.rpc("set_profile_pin", { p_profile: profileA, p_pin: "9999" })).error).not.toBeNull();
    expect((await b.client.rpc("profile_has_pin", { p_profile: profileA })).data).toBe(false);
    expect((await b.client.from("screen_pins").select("*")).data ?? []).toHaveLength(0);
    expect((await b.client.from("pin_attempts").select("*")).data ?? []).toHaveLength(0);
    expect((await b.client.from("pin_salt").select("*")).data ?? []).toHaveLength(0);
    expect((await b.client.from("qr_codes").select("id").eq("profile_id", profileA)).data ?? []).toHaveLength(0);
    // Nemmeno il titolare rilegge il PIN o il sale: solo il database.
    expect((await a.client.from("screen_pins").select("*")).data ?? []).toHaveLength(0);
    expect((await reveal("9999")).status).toBe("wrong");
  });

  it("C4: togliendo il PIN i codici tornano visibili e i vecchi tentativi spariscono", async () => {
    expect((await a.client.rpc("set_profile_pin", { p_profile: profileA, p_pin: "" })).error).toBeNull();
    const screen = await publicScreen();
    expect(screen.screen).toMatchObject({ pin: false, locked: false });
    expect(JSON.stringify(screen.tiles)).toContain(CODE);
    expect((await reveal("4821")).status).toBe("not_found");
    const left = await adminClient().from("pin_attempts").select("profile_id").eq("profile_id", profileA);
    expect(left.data ?? []).toHaveLength(0);
  });
});
