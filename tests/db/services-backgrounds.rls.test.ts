import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminClient, anonClient, createTestUser, deleteTestUser, type TestUser } from "./helpers";

// T1.5: catalogo dei servizi (link_services) e raccolta di sfondi
// (backgrounds), docs/PIANO-GRAFICA.md. Configurazione leggibile da tutti,
// scrivibile solo dal server; sfondi premium riservati ai moduli a pagamento.
describe("RLS T1.5: servizi e sfondi", () => {
  let a: TestUser;
  let b: TestUser;
  let orgA: string;
  let profileA: string;
  let screenA: string;
  const slug = `vetro-${randomUUID().slice(0, 8)}`;
  const premiumKey = `premium-${randomUUID().slice(0, 8)}`;

  beforeAll(async () => {
    a = await createTestUser("a");
    b = await createTestUser("b");
    orgA = (await a.client.rpc("create_organization", { org_name: "Bar A" })).data as string;

    const profile = await a.client
      .from("profiles")
      .insert({ organization_id: orgA, profile_type: "restaurant", category: "bar", slug, name: { es: "Bar A" } })
      .select("id")
      .single();
    expect(profile.error).toBeNull();
    profileA = profile.data!.id;

    const screen = await a.client
      .from("screens")
      .insert({ profile_id: profileA, name: "Principal", audience: "default" })
      .select("id")
      .single();
    expect(screen.error).toBeNull();
    screenA = screen.data!.id;

    const premium = await adminClient().from("backgrounds").insert({
      key: premiumKey,
      background_group: "sea",
      names: { es: "Premium de prueba" },
      image: "/sfondi/mare-onde.webp",
      tone: "light",
      premium: true,
    });
    expect(premium.error).toBeNull();
  });

  afterAll(async () => {
    await adminClient().from("organizations").delete().eq("id", orgA);
    await adminClient().from("backgrounds").delete().eq("key", premiumKey);
    await deleteTestUser(a);
    await deleteTestUser(b);
  });

  it("servizi e sfondi sono leggibili anche senza account", async () => {
    const anon = anonClient();
    const services = await anon.from("link_services").select("key, icon, background").eq("active", true);
    expect(services.error).toBeNull();
    // Catalogo degli screenshot di Eros: circa 75 servizi.
    expect(services.data!.length).toBeGreaterThanOrEqual(70);
    expect(services.data!.map((s) => s.key)).toEqual(
      expect.arrayContaining(["whatsapp", "instagram", "google_maps", "signal", "revolut", "soundcloud", "github"]),
    );
    // Amazon: icona generica finché manca il permesso scritto, mai il logo.
    expect(services.data!.find((s) => s.key === "amazon")?.icon).toBeNull();
    // OnlyFans: nessun kit del marchio ufficiale, icona generica.
    expect(services.data!.find((s) => s.key === "onlyfans")?.icon).toBeNull();

    const backgrounds = await anon.from("backgrounds").select("key, image, premium").eq("premium", false);
    expect(backgrounds.error).toBeNull();
    expect(backgrounds.data!.length).toBeGreaterThanOrEqual(20);
  });

  it("nessun account può modificare i cataloghi", async () => {
    for (const client of [anonClient(), a.client]) {
      const insert = await client.from("link_services").insert({
        key: "malvado",
        service_group: "social",
        name: "Malvado",
        icon: "/brand/x.svg",
        background: "#000000",
      });
      expect(insert.error).not.toBeNull();

      await client.from("backgrounds").update({ premium: false }).eq("key", premiumKey);
      await client.from("backgrounds").delete().eq("key", "dune");
    }
    const premium = await adminClient().from("backgrounds").select("premium").eq("key", premiumKey).single();
    expect(premium.data?.premium).toBe(true);
    const dune = await adminClient().from("backgrounds").select("key").eq("key", "dune");
    expect(dune.data).toHaveLength(1);
  });

  it("il titolare sceglie uno sfondo gratuito e il servizio di un'icona", async () => {
    const update = await a.client.from("profiles").update({ background: "dune" }).eq("id", profileA).select("background");
    expect(update.error).toBeNull();
    expect(update.data).toEqual([{ background: "dune" }]);

    const tile = await a.client.from("tiles").insert({
      screen_id: screenA,
      type: "link",
      icon: "camera",
      service: "instagram",
      label: { es: "Instagram" },
      config: { url: "https://example.com/ig" },
    });
    expect(tile.error).toBeNull();
  });

  it("uno sfondo premium non si sceglie senza il modulo a pagamento", async () => {
    const update = await a.client.from("profiles").update({ background: premiumKey }).eq("id", profileA);
    expect(update.error?.message).toMatch(/pagamento/);
  });

  it("un secondo account non cambia lo sfondo né le icone del primo", async () => {
    const update = await b.client.from("profiles").update({ background: "cena-scura" }).eq("id", profileA).select("id");
    expect(update.data ?? []).toHaveLength(0);
    const tiles = await b.client.from("tiles").update({ service: "tiktok" }).eq("screen_id", screenA).select("id");
    expect(tiles.data ?? []).toHaveLength(0);

    const check = await adminClient().from("profiles").select("background").eq("id", profileA).single();
    expect(check.data?.background).toBe("dune");
  });

  it("la schermata pubblica restituisce sfondo e logo del servizio", async () => {
    await a.client.from("profiles").update({ status: "published" }).eq("id", profileA);
    const { data } = await anonClient().rpc("get_public_screen", { p_slug: slug });
    expect(data.status).toBe("ok");
    expect(data.profile.background).toEqual({ key: "dune", image: "/sfondi/dune.webp", tone: "dark" });
    expect(data.tiles[0].service).toMatchObject({ key: "instagram", icon: "/brand/instagram.svg", night: "keep" });
  });
});
