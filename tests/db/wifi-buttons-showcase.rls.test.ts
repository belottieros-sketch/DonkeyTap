import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminClient, anonClient, createTestUser, deleteTestUser, type TestUser } from "./helpers";

// C4 (Wi-Fi con "Copia la password"), pulsanti nelle schede e G1 (vetrina della
// casa). Permessi con due account: B non collega le case di A né la sua vetrina.
describe("RLS T1.5: Wi-Fi, pulsanti delle schede e vetrina", () => {
  let a: TestUser;
  let b: TestUser;
  let orgA: string;
  let orgB: string;
  let houseA: string;
  let showcaseA: string;
  let profileB: string;
  let screenA: string;
  const id = randomUUID().slice(0, 8);
  const houseSlug = `casa-${id}`;
  const showcaseSlug = `vetrina-${id}`;

  const newProfile = async (user: TestUser, org: string, slug: string) => {
    const res = await user.client
      .from("profiles")
      .insert({ organization_id: org, profile_type: "rental", category: "apartment", slug, name: { es: slug } })
      .select("id")
      .single();
    expect(res.error).toBeNull();
    return res.data!.id as string;
  };

  beforeAll(async () => {
    a = await createTestUser("a");
    b = await createTestUser("b");
    orgA = (await a.client.rpc("create_organization", { org_name: "Case A" })).data as string;
    orgB = (await b.client.rpc("create_organization", { org_name: "Case B" })).data as string;
    houseA = await newProfile(a, orgA, houseSlug);
    showcaseA = await newProfile(a, orgA, showcaseSlug);
    profileB = await newProfile(b, orgB, `altra-${id}`);
    const screen = await a.client
      .from("screens")
      .insert({ profile_id: houseA, name: "Principal", audience: "default" })
      .select("id")
      .single();
    expect(screen.error).toBeNull();
    screenA = screen.data!.id;
    expect(
      (await a.client.from("profiles").update({ status: "published" }).in("id", [houseA, showcaseA])).error,
    ).toBeNull();
  });

  afterAll(async () => {
    await adminClient().from("organizations").delete().in("id", [orgA, orgB].filter(Boolean));
    await deleteTestUser(a);
    await deleteTestUser(b);
  });

  const wifi = (config: Record<string, unknown>) =>
    a.client.from("tiles").insert({ screen_id: screenA, type: "wifi", icon: "wifi", label: { es: "Wi-Fi" }, config });

  it("C4: il Wi-Fi accetta solo rete e password coerenti con la protezione", async () => {
    expect((await wifi({ ssid: "Casa_5G", password: "segreta-123", security: "WPA" })).error).toBeNull();
    expect((await wifi({ ssid: "Casa", password: "corta", security: "WPA" })).error).not.toBeNull();
    expect((await wifi({ ssid: "Casa", password: "x", security: "nopass" })).error).not.toBeNull();
    expect((await wifi({ ssid: "", password: "segreta-123", security: "WPA" })).error).not.toBeNull();
    expect((await wifi({ ssid: "Casa", password: "segreta-123", security: "altro" })).error).not.toBeNull();
    expect((await wifi({ ssid: "Casa aperta", security: "nopass" })).error).toBeNull();

    const { data } = await anonClient().rpc("get_public_screen", { p_slug: houseSlug });
    const tile = data.tiles.find((t: { type: string }) => t.type === "wifi");
    expect(tile.config).toEqual({ ssid: "Casa_5G", password: "segreta-123", security: "WPA" });
  });

  it("le schede hanno al massimo 3 pulsanti con link ammessi", async () => {
    const panel = (buttons: unknown) =>
      a.client.from("tiles").insert({
        screen_id: screenA, type: "panel", icon: "bed", label: { es: "Casa" }, config: { body: { es: "Costa Adeje" }, buttons },
      });
    const ok = { label: { es: "Reservar" }, href: "https://example.com/reserva" };
    expect((await panel([ok, { label: { es: "Guía" }, href: `/p/${houseSlug}` }, { label: { es: "Llamar" }, href: "tel:+34600000009" }])).error).toBeNull();
    expect((await panel([ok, ok, ok, ok])).error).not.toBeNull();
    expect((await panel([{ label: { es: "X" }, href: "javascript:alert(1)" }])).error).not.toBeNull();
    expect((await panel([{ label: { es: "X" }, href: "http://example.com" }])).error).not.toBeNull();
    expect((await panel([{ label: {}, href: "https://example.com" }])).error).not.toBeNull();
    expect((await panel([{ label: { es: "X" }, href: "/p/../admin" }])).error).not.toBeNull();
  });

  it("G1: un'icona della vetrina può aprire la pagina di una casa (/p/{slug}), nient'altro di interno", async () => {
    const link = (url: string) =>
      a.client.from("tiles").insert({ screen_id: screenA, type: "link", icon: "bed", label: { es: "Casa" }, config: { url } });
    expect((await link(`/p/${houseSlug}`)).error).toBeNull();
    for (const url of ["/p/../x", "/admin", "/p/Casa", "//evil.com"]) expect((await link(url)).error).not.toBeNull();
  });

  it("G1: la casa indica la vetrina della stessa organizzazione, che arriva ai visitatori", async () => {
    expect(
      (await a.client.from("profiles").update({ showcase_profile_id: showcaseA }).eq("id", houseA)).error,
    ).toBeNull();
    const { data } = await anonClient().rpc("get_public_screen", { p_slug: houseSlug });
    expect(data.profile.showcase).toEqual({ slug: showcaseSlug, name: { es: showcaseSlug } });

    // Vetrina di un'altra organizzazione o se stessa: rifiutate.
    expect((await a.client.from("profiles").update({ showcase_profile_id: profileB }).eq("id", houseA)).error).not.toBeNull();
    expect((await a.client.from("profiles").update({ showcase_profile_id: houseA }).eq("id", houseA)).error).not.toBeNull();
  });

  it("B non cambia la vetrina né la barra delle case di A", async () => {
    await b.client.from("profiles").update({ showcase_profile_id: null, bar_save: false }).eq("id", houseA);
    const { data } = await adminClient().from("profiles").select("showcase_profile_id, bar_save").eq("id", houseA).single();
    expect(data).toEqual({ showcase_profile_id: showcaseA, bar_save: true });
    // B non può nemmeno indicare la casa di A come sua vetrina.
    expect((await b.client.from("profiles").update({ showcase_profile_id: houseA }).eq("id", profileB)).error).not.toBeNull();
  });

  it("una vetrina non pubblicata non compare nel riquadro", async () => {
    expect((await a.client.from("profiles").update({ status: "draft" }).eq("id", showcaseA)).error).toBeNull();
    const { data } = await anonClient().rpc("get_public_screen", { p_slug: houseSlug });
    expect(data.profile.showcase).toBeNull();
  });
});
