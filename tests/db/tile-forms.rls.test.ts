import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminClient, anonClient, createOrganization, createTestUser, deleteTestUser, type TestUser } from "./helpers";

// Icona Modulo (decisioni di Eros del 2026-12-25, docs/PIANO-MODULO.md):
// configurazione controllata dal database, invio solo con submit_form,
// richieste leggibili solo dai membri della pagina; un secondo account non le
// vede, non le cambia e non legge l'email di avviso.
describe("RLS icona Modulo", () => {
  let a: TestUser;
  let b: TestUser;
  let orgA: string;
  let orgB: string;
  let profileA: string;
  let screenA: string;
  let formA: string;
  const slugA = `form-${randomUUID().slice(0, 8)}`;
  const config = {
    kind: "booking",
    intro: { it: "Prenota il tuo tavolo" },
    fields: [
      { id: "name", type: "text", label: { it: "Nome", en: "Name" }, required: true },
      { id: "email", type: "email", label: { it: "Email" } },
      { id: "date", type: "date", label: { it: "Data" }, required: true },
      { id: "people", type: "number", label: { it: "Persone" } },
      { id: "area", type: "choice", label: { it: "Dove" }, options: [{ it: "Dentro", en: "Inside" }, { it: "Fuori", en: "Outside" }] },
      { id: "kids", type: "checkbox", label: { it: "Con bambini" } },
    ],
    thanks: { it: "Grazie, ti confermiamo presto" },
  };
  const visitor = `ana-${randomUUID().slice(0, 8)}@example.com`;
  const tomorrow = new Date(Date.now() + 86_400_000).toISOString().slice(0, 10);
  const submit = (answers: Record<string, string>, extra: Partial<{ p_copy: boolean; p_client: string; p_tile: string }> = {}) =>
    anonClient().rpc("submit_form", {
      p_slug: slugA,
      p_tile: extra.p_tile ?? formA,
      p_answers: answers,
      p_copy: extra.p_copy ?? false,
      p_language: "en",
      p_client: extra.p_client ?? `rete-${randomUUID()}`,
    });

  beforeAll(async () => {
    a = await createTestUser("form-a");
    b = await createTestUser("form-b");
    orgA = await createOrganization(a, "Org Modulo A");
    orgB = await createOrganization(b, "Org Modulo B");
    const created = await a.client.rpc("create_profile", { p_org: orgA, p_template: "restaurant", p_name: "Modulo", p_slug: slugA, p_language: "it" });
    if (created.error) throw created.error;
    profileA = created.data as string;
    screenA = ((await a.client.from("screens").select("id").eq("profile_id", profileA).single()).data as { id: string }).id;
    const tile = await a.client.from("tiles").insert({ screen_id: screenA, type: "form", icon: "form", label: { it: "Prenota" }, config }).select("id").single();
    if (tile.error) throw tile.error;
    formA = (tile.data as { id: string }).id;
  });

  afterAll(async () => {
    await adminClient().from("organizations").delete().in("id", [orgA, orgB].filter(Boolean));
    await deleteTestUser(a);
    await deleteTestUser(b);
  });

  it("la configurazione si controlla nel database", async () => {
    const bad = [
      { ...config, kind: "order" },
      { ...config, fields: [] },
      { ...config, fields: [config.fields[0], config.fields[0]] },
      { ...config, fields: [{ id: "x", type: "choice", label: { it: "X" }, options: [{ it: "solo una" }] }] },
      { ...config, fields: [{ id: "x", type: "text", label: { it: "X" }, options: [{ it: "a" }, { it: "b" }] }] },
      { ...config, fields: [{ id: "X Y", type: "text", label: { it: "X" } }] },
      { ...config, fields: [{ id: "x", type: "file", label: { it: "X" } }] },
      { ...config, script: "<b>" },
      { ...config, fields: Array.from({ length: 13 }, (_, i) => ({ id: `f${i}`, type: "text", label: { it: "X" } })) },
    ];
    for (const c of bad) {
      const res = await a.client.from("tiles").insert({ screen_id: screenA, type: "form", icon: "form", label: { it: "No" }, config: c });
      expect(res.error, JSON.stringify(c).slice(0, 80)).not.toBeNull();
    }
  });

  it("una pagina in bozza non riceve richieste", async () => {
    const res = await submit({ name: "Ana", date: tomorrow });
    expect(res.error).not.toBeNull();
  });

  it("il visitatore manda la richiesta; si ricontrollano le risposte", async () => {
    await a.client.from("profiles").update({ status: "published" }).eq("id", profileA);
    await a.client.from("form_settings").upsert({ profile_id: profileA, notify_email: "titolare@example.com", notify_sealed: "sigillo" });

    expect((await submit({ date: tomorrow })).error).not.toBeNull(); // nome obbligatorio
    expect((await submit({ name: "Ana", date: "2020-01-01" })).error).not.toBeNull();
    expect((await submit({ name: "Ana", date: tomorrow, email: "non-email" })).error).not.toBeNull();
    expect((await submit({ name: "Ana", date: tomorrow, area: "7" })).error).not.toBeNull();
    expect((await submit({ name: "x".repeat(201), date: tomorrow })).error).not.toBeNull();

    const ok = await submit({ name: " Ana ", date: tomorrow, email: visitor.toUpperCase(), people: "4", area: "1", kids: "on", extra: "ignorato" }, { p_copy: true });
    expect(ok.error).toBeNull();
    const data = ok.data as { id: string; copy_to: string | null; notify: string | null; answers: { id: string; label: string; value: string }[] };
    // Al visitatore torna solo l'email cifrata del titolare, mai quella in chiaro.
    expect(data.notify).toBe("sigillo");
    expect(JSON.stringify(data)).not.toContain("titolare@example.com");
    expect(data.copy_to).toBe(visitor);
    // Le domande in copia nella lingua della pagina; la scelta come testo.
    expect(data.answers.find((x) => x.id === "name")).toMatchObject({ label: "Nome", value: "Ana" });
    expect(data.answers.find((x) => x.id === "area")?.value).toBe("Fuori");
    expect(data.answers.find((x) => x.id === "kids")?.value).toBe("true");
    expect(data.answers.some((x) => x.id === "extra")).toBe(false);

    // Una sola copia al giorno per lo stesso indirizzo.
    const again = await submit({ name: "Ana", date: tomorrow, email: visitor }, { p_copy: true });
    expect((again.data as { copy_to: string | null }).copy_to).toBeNull();
  });

  it("limite: 3 richieste al giorno per rete", async () => {
    const client = `rete-${randomUUID()}`;
    for (let i = 0; i < 3; i++) expect((await submit({ name: `N${i}`, date: tomorrow }, { p_client: client })).error).toBeNull();
    const fourth = await submit({ name: "N4", date: tomorrow }, { p_client: client });
    expect(fourth.error?.code).toBe("P0429");
  });

  it("solo i membri leggono e gestiscono le richieste e l'email di avviso", async () => {
    expect((await anonClient().from("form_submissions").select("id")).data ?? []).toHaveLength(0);
    expect((await anonClient().from("form_submissions").insert({ profile_id: profileA, kind: "info", answers: [], client: "x" })).error).not.toBeNull();
    expect((await b.client.from("form_submissions").select("id").eq("profile_id", profileA)).data ?? []).toHaveLength(0);
    expect((await b.client.from("form_settings").select("notify_email").eq("profile_id", profileA)).data ?? []).toHaveLength(0);
    expect((await b.client.from("form_settings").upsert({ profile_id: profileA, notify_email: "ladro@example.com" })).error).not.toBeNull();

    const mine = await a.client.from("form_submissions").select("id, status, tile_label, answers").eq("profile_id", profileA);
    expect(mine.data!.length).toBeGreaterThan(3);
    expect(mine.data![0].tile_label).toBe("Prenota");
    const id = mine.data![0].id as string;

    await b.client.from("form_submissions").update({ status: "closed" }).eq("id", id);
    await b.client.from("form_submissions").delete().eq("id", id);
    expect((await adminClient().from("form_submissions").select("status").eq("id", id).single()).data?.status).toBe("new");

    expect((await a.client.from("form_submissions").update({ status: "closed" }).eq("id", id)).error).toBeNull();
    const closed = await adminClient().from("form_submissions").select("status, closed_at").eq("id", id).single();
    expect(closed.data?.status).toBe("closed");
    expect(closed.data?.closed_at).not.toBeNull();
    // Le risposte non si riscrivono.
    expect((await a.client.from("form_submissions").update({ answers: [] }).eq("id", id)).error).not.toBeNull();
    expect((await a.client.from("form_submissions").delete().eq("id", id)).error).toBeNull();
    expect((await adminClient().from("form_submissions").select("id").eq("id", id)).data).toHaveLength(0);
  });

  it("il pallino della Modalità titolare conta le richieste nuove", async () => {
    const panel = await a.client.rpc("owner_panel", { p_slug: slugA });
    expect((panel.data as { requests_new: number }).requests_new).toBeGreaterThan(2);
    expect((await b.client.rpc("owner_panel", { p_slug: slugA })).data).toBeNull();
  });

  it("un modulo nascosto non riceve richieste", async () => {
    await a.client.from("tiles").update({ visible: false }).eq("id", formA);
    expect((await submit({ name: "Ana", date: tomorrow })).error).not.toBeNull();
    await a.client.from("tiles").update({ visible: true }).eq("id", formA);
  });
});
