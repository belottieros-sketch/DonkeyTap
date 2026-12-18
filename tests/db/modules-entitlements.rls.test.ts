import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminClient, anonClient, createTestUser, deleteTestUser, type TestUser } from "./helpers";

// T1.5: moduli a pagamento (modules) e moduli accesi per profilo
// (entitlements), docs/PIANO-GRAFICA.md. Il catalogo è leggibile da tutti; il
// titolare legge i suoi moduli ma non li accende; un secondo account non vede
// quelli del primo. "Senza marchio" toglie il marchio DonkeyTap dalla
// schermata pubblica; "Sfondi premium" sblocca gli sfondi premium.
describe("RLS T1.5: moduli ed entitlements", () => {
  let a: TestUser;
  let b: TestUser;
  let orgA: string;
  let profileA: string;
  const slug = `moduli-${randomUUID().slice(0, 8)}`;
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

    const screen = await a.client.from("screens").insert({ profile_id: profileA, name: "Principal", audience: "default" });
    expect(screen.error).toBeNull();
    await a.client.from("profiles").update({ status: "published" }).eq("id", profileA);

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

  it("il catalogo dei moduli è leggibile senza account, con prezzo e valuta", async () => {
    const { data, error } = await anonClient().from("modules").select("key, monthly_price_cents, currency, names");
    expect(error).toBeNull();
    expect(data!.map((m) => m.key)).toEqual(expect.arrayContaining(["no_branding", "custom_background"]));
    const noBranding = data!.find((m) => m.key === "no_branding")!;
    expect(noBranding.currency).toBe("EUR");
    expect(noBranding.names.it).toBe("Senza marchio");
  });

  it("nessun account cambia il catalogo né accende moduli da solo", async () => {
    for (const client of [anonClient(), a.client]) {
      const price = await client.from("modules").update({ monthly_price_cents: 0 }).eq("key", "no_branding").select();
      expect(price.data ?? []).toHaveLength(0);
      const grant = await client
        .from("entitlements")
        .insert({ profile_id: profileA, module_key: "no_branding", origin: "gift" });
      expect(grant.error).not.toBeNull();
    }
    const { data } = await adminClient().from("modules").select("monthly_price_cents").eq("key", "no_branding").single();
    expect(data!.monthly_price_cents).toBeGreaterThan(0);
  });

  it("versione gratuita: la schermata pubblica mostra il marchio", async () => {
    const { data } = await anonClient().rpc("get_public_screen", { p_slug: slug });
    expect(data.status).toBe("ok");
    expect(data.branding).toBe(true);
  });

  it("con 'Senza marchio' attivo il marchio sparisce; il titolare lo vede, il secondo account no", async () => {
    const grant = await adminClient()
      .from("entitlements")
      .insert({ profile_id: profileA, module_key: "no_branding", origin: "admin" })
      .select("id")
      .single();
    expect(grant.error).toBeNull();

    const { data } = await anonClient().rpc("get_public_screen", { p_slug: slug });
    expect(data.branding).toBe(false);

    const own = await a.client.from("entitlements").select("module_key").eq("profile_id", profileA);
    expect(own.data!.map((e) => e.module_key)).toEqual(["no_branding"]);
    const other = await b.client.from("entitlements").select("module_key").eq("profile_id", profileA);
    expect(other.data).toHaveLength(0);
    const anon = await anonClient().from("entitlements").select("module_key");
    expect(anon.data ?? []).toHaveLength(0);

    // Il titolare non può spegnerlo né allungarlo da solo.
    const extend = await a.client.from("entitlements").update({ valid_to: null }).eq("id", grant.data!.id).select();
    expect(extend.data ?? []).toHaveLength(0);
  });

  it("un modulo scaduto non vale più", async () => {
    await adminClient()
      .from("entitlements")
      .update({ valid_from: "2020-01-01T00:00:00Z", valid_to: "2020-02-01T00:00:00Z" })
      .eq("profile_id", profileA)
      .eq("module_key", "no_branding");
    const { data } = await anonClient().rpc("get_public_screen", { p_slug: slug });
    expect(data.branding).toBe(true);
  });

  it("gli sfondi premium si sbloccano solo con 'Sfondi premium'", async () => {
    const refused = await a.client.from("profiles").update({ background: premiumKey }).eq("id", profileA);
    expect(refused.error?.message).toMatch(/pagamento/);

    const grant = await adminClient()
      .from("entitlements")
      .insert({ profile_id: profileA, module_key: "custom_background", origin: "admin" });
    expect(grant.error).toBeNull();

    const allowed = await a.client.from("profiles").update({ background: premiumKey }).eq("id", profileA);
    expect(allowed.error).toBeNull();
    // Il secondo account non può usarlo sul profilo del primo.
    const other = await b.client.from("profiles").update({ background: null }).eq("id", profileA).select();
    expect(other.data ?? []).toHaveLength(0);
  });
});
