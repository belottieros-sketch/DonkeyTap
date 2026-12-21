import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminClient, anonClient, createOrganization, createTestUser, deleteTestUser, type TestUser } from "./helpers";

// T3: QR permanenti e contatori R5. Il QR non cambia e non si spegne (principio 4);
// cambiata la destinazione, lo stesso codice apre quella nuova; un secondo
// account non vede né tocca QR e statistiche del primo.
describe("RLS T3: QR permanenti e statistiche (R5)", () => {
  let a: TestUser;
  let b: TestUser;
  let orgA: string;
  let orgB: string;
  let profileA: string;
  let profileB: string;
  let panelA: string;
  let wifiA: string;
  let panelB: string;
  let primaryCode: string;
  const slugA = `qr-a-${randomUUID().slice(0, 8)}`;

  const newProfile = async (user: TestUser, org: string, slug: string) => {
    const res = await user.client.rpc("create_profile", { p_org: org, p_template: "restaurant", p_name: "Prova QR", p_slug: slug, p_language: "it" });
    if (res.error) throw res.error;
    return res.data as string;
  };
  const screenOf = async (user: TestUser, profile: string) =>
    ((await user.client.from("screens").select("id").eq("profile_id", profile).single()).data as { id: string }).id;
  const addTile = async (user: TestUser, screen: string, type: "panel" | "wifi" | "contact") => {
    const config =
      type === "panel" ? { body: { it: "Orari" } } : type === "wifi" ? { ssid: "Casa", password: "password1", security: "WPA" } : { kind: "phone", value: "+390301234567" };
    const res = await user.client.from("tiles").insert({ screen_id: screen, type, icon: "wifi", label: { it: type }, config }).select("id").single();
    if (res.error) throw res.error;
    return (res.data as { id: string }).id;
  };

  beforeAll(async () => {
    a = await createTestUser("qr-a");
    b = await createTestUser("qr-b");
    orgA = await createOrganization(a, "Org QR A");
    orgB = await createOrganization(b, "Org QR B");
    profileA = await newProfile(a, orgA, slugA);
    profileB = await newProfile(b, orgB, `qr-b-${randomUUID().slice(0, 8)}`);
    const screenA = await screenOf(a, profileA);
    panelA = await addTile(a, screenA, "panel");
    wifiA = await addTile(a, screenA, "wifi");
    panelB = await addTile(b, await screenOf(b, profileB), "panel");
  });

  afterAll(async () => {
    await adminClient().from("organizations").delete().in("id", [orgA, orgB].filter(Boolean));
    await deleteTestUser(a);
    await deleteTestUser(b);
  });

  it("ogni pagina nasce con il suo QR principale, con un codice casuale che non deriva dallo slug", async () => {
    // Il QR Wi-Fi (C2, T5) nasce con l'icona Wi-Fi: qui si guardano gli altri.
    const res = await a.client.from("qr_codes").select("code, is_primary, active, name, tile_id").eq("profile_id", profileA).eq("is_wifi", false);
    expect(res.error).toBeNull();
    expect(res.data).toHaveLength(1);
    const qr = res.data![0];
    expect(qr).toMatchObject({ is_primary: true, active: true, name: null, tile_id: null });
    expect(qr.code).toMatch(/^[a-hjkmnp-z2-9]{8}$/);
    expect(slugA).not.toContain(qr.code);
    primaryCode = qr.code;
  });

  it("un secondo account e i visitatori non vedono né creano QR del primo", async () => {
    expect((await b.client.from("qr_codes").select("id").eq("profile_id", profileA)).data).toEqual([]);
    expect((await anonClient().from("qr_codes").select("id")).error).not.toBeNull();
    const intruder = await b.client.from("qr_codes").insert({ profile_id: profileA, name: "Rubato" });
    expect(intruder.error).not.toBeNull();
    const update = await b.client.from("qr_codes").update({ active: false }).eq("profile_id", profileA).select("id");
    expect(update.data ?? []).toEqual([]);
  });

  it("QR di campagna: nome e scheda della stessa pagina, mai di un'altra o un'icona qualsiasi", async () => {
    const ok = await a.client.from("qr_codes").insert({ profile_id: profileA, name: "Volantino estate", tile_id: panelA }).select("code, is_primary").single();
    expect(ok.error).toBeNull();
    expect(ok.data).toMatchObject({ is_primary: false });
    expect((await a.client.from("qr_codes").insert({ profile_id: profileA, name: "Altrui", tile_id: panelB })).error).not.toBeNull();
    const screenA = await screenOf(a, profileA);
    const phone = await addTile(a, screenA, "contact");
    expect((await a.client.from("qr_codes").insert({ profile_id: profileA, name: "Telefono", tile_id: phone })).error).not.toBeNull();
    // Nessuno si crea un secondo QR principale o sceglie il codice.
    expect((await a.client.from("qr_codes").insert({ profile_id: profileA, is_primary: true })).error).not.toBeNull();
    expect((await a.client.from("qr_codes").insert({ profile_id: profileA, code: "abcdefgh" })).error).not.toBeNull();
  });

  it("il codice non si cambia, il QR non si cancella e il principale non si spegne", async () => {
    expect((await a.client.from("qr_codes").update({ code: "abcdefgh" }).eq("code", primaryCode)).error).not.toBeNull();
    await a.client.from("qr_codes").delete().eq("code", primaryCode);
    expect((await a.client.from("qr_codes").select("id").eq("code", primaryCode)).data).toHaveLength(1);
    expect((await a.client.from("qr_codes").update({ active: false }).eq("code", primaryCode)).error).not.toBeNull();
  });

  it("T3: cambiata la destinazione, lo stesso codice apre quella nuova; anche dopo il cambio di slug", async () => {
    const qr = await a.client.from("qr_codes").insert({ profile_id: profileA, name: "Cartello Wi-Fi" }).select("id, code").single();
    const code = (qr.data as { code: string }).code;
    const scan = async () => (await anonClient().rpc("scan_qr", { p_code: code.toUpperCase(), p_count: false })).data;
    expect(await scan()).toEqual({ status: "ok", slug: slugA, tile: null });

    await a.client.from("qr_codes").update({ tile_id: wifiA }).eq("code", code);
    expect(await scan()).toEqual({ status: "ok", slug: slugA, tile: wifiA });

    const newSlug = `${slugA}-nuovo`;
    expect((await a.client.from("profiles").update({ slug: newSlug }).eq("id", profileA)).error).toBeNull();
    expect(await scan()).toEqual({ status: "ok", slug: newSlug, tile: wifiA });

    // Un QR di campagna spento apre comunque la pagina (non si spegne mai del tutto).
    await a.client.from("qr_codes").update({ active: false }).eq("code", code);
    expect(await scan()).toEqual({ status: "ok", slug: newSlug, tile: null });
    expect((await anonClient().rpc("scan_qr", { p_code: "zzzzzzzz" })).data).toEqual({ status: "not_found" });
  });

  it("R5: si contano scansioni e tocchi solo delle pagine pubblicate, per giorno, senza dati di chi guarda", async () => {
    const anon = anonClient();
    const { data: slugRow } = await a.client.from("profiles").select("slug").eq("id", profileA).single();
    const slug = (slugRow as { slug: string }).slug;
    // Bozza: niente conteggi.
    await anon.rpc("scan_qr", { p_code: primaryCode });
    await anon.rpc("record_event", { p_slug: slug, p_kind: "call" });
    expect((await a.client.from("events").select("id").eq("profile_id", profileA)).data).toEqual([]);

    await a.client.from("profiles").update({ status: "published" }).eq("id", profileA);
    await anon.rpc("scan_qr", { p_code: primaryCode });
    await anon.rpc("scan_qr", { p_code: primaryCode });
    await anon.rpc("scan_qr", { p_code: primaryCode, p_count: false }); // robot
    await anon.rpc("record_event", { p_slug: slug, p_kind: "panel", p_tile: panelA });
    await anon.rpc("record_event", { p_slug: slug, p_kind: "panel", p_tile: panelB }); // icona di un'altra pagina
    await anon.rpc("record_event", { p_slug: slug, p_kind: "hack" });

    const rows = (await a.client.from("events").select("kind, count, qr_id, tile_id, day").eq("profile_id", profileA)).data!;
    const scans = rows.find((r) => r.kind === "scan");
    expect(scans).toMatchObject({ count: 2, tile_id: null });
    expect(scans!.qr_id).not.toBeNull();
    expect(rows.filter((r) => r.kind === "panel")).toEqual([expect.objectContaining({ count: 1, tile_id: panelA })]);
    expect(rows).toHaveLength(2);
    expect(Object.keys(rows[0]).sort()).toEqual(["count", "day", "kind", "qr_id", "tile_id"]);

    // Il secondo account e i visitatori non leggono né scrivono le statistiche.
    expect((await b.client.from("events").select("id").eq("profile_id", profileA)).data).toEqual([]);
    expect((await anon.from("events").select("id")).error).not.toBeNull();
    expect((await a.client.from("events").insert({ profile_id: profileA, kind: "scan", day: "2026-01-01", count: 999 })).error).not.toBeNull();
    expect((await anon.rpc("bump_event", { p_profile: profileA, p_kind: "scan", p_qr: null, p_tile: null })).error).not.toBeNull();
  });
});
