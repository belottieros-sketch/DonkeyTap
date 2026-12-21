import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import { adminClient, anonClient, createOrganization, createTestUser, deleteTestUser, type TestUser } from "./helpers";

// T5 (C1): schede a blocchi. Il database ricontrolla ogni blocco
// (public.is_valid_panel_blocks) e solo chi modifica il profilo cambia i
// blocchi; i visitatori li leggono da get_public_screen dei profili pubblicati.
describe("RLS T5: schede a blocchi", () => {
  let a: TestUser;
  let b: TestUser;
  let orgA: string;
  let orgB: string;
  let profileA: string;
  let panelA: string;
  const slugA = `blocchi-a-${randomUUID().slice(0, 8)}`;

  const blocks = [
    { type: "contacts", title: { it: "Uffici" }, items: [{ label: { it: "Anagrafe" }, kind: "phone", value: "+390307479207" }] },
    {
      type: "hours",
      periods: [
        { label: { it: "Estate" }, from: "04-01", to: "09-30", days: { mon: [["15:00", "19:00"]], sun: [] } },
        { label: { it: "Inverno" }, from: "10-01", to: "03-31", days: { mon: [["13:00", "17:00"]], sun: [] } },
      ],
    },
    { type: "weekly", items: [{ day: "mon", label: { it: "Organico" }, color: "brown" }] },
  ];

  beforeAll(async () => {
    a = await createTestUser("blocchi-a");
    b = await createTestUser("blocchi-b");
    orgA = await createOrganization(a, "Org Blocchi A");
    orgB = await createOrganization(b, "Org Blocchi B");
    const res = await a.client.rpc("create_profile", { p_org: orgA, p_template: "municipality", p_name: "Comune blocchi", p_slug: slugA, p_language: "it" });
    if (res.error) throw res.error;
    profileA = res.data as string;
    const screen = ((await a.client.from("screens").select("id").eq("profile_id", profileA).single()).data as { id: string }).id;
    const tile = await a.client.from("tiles").insert({ screen_id: screen, type: "panel", icon: "recycle", label: { it: "Rifiuti" }, config: {} }).select("id").single();
    if (tile.error) throw tile.error;
    panelA = (tile.data as { id: string }).id;
  });

  afterAll(async () => {
    await adminClient().from("organizations").delete().in("id", [orgA, orgB].filter(Boolean));
    await deleteTestUser(a);
    await deleteTestUser(b);
  });

  it("una scheda nasce vuota e il titolare le aggiunge blocchi validi", async () => {
    const { error } = await a.client.from("tiles").update({ config: { blocks } }).eq("id", panelA);
    expect(error).toBeNull();
  });

  it("il database rifiuta blocchi non validi anche scavalcando l'editor", async () => {
    const bad = [
      [{ type: "contacts", items: [{ label: { it: "x" }, kind: "phone", value: "javascript:alert(1)" }] }],
      [{ type: "contacts", items: [{ label: { it: "x" }, kind: "web", value: "http://non-sicuro.it" }] }],
      [{ type: "hours", periods: [{ from: "04-01", days: { mon: [["08:30", "12:30"]] } }] }],
      [{ type: "weekly", items: [{ day: "lun", label: { it: "x" } }] }],
      [{ type: "html", body: "<script>" }],
      [],
    ];
    for (const config of bad) {
      const { error } = await a.client.from("tiles").update({ config: { blocks: config } }).eq("id", panelA);
      expect(error, JSON.stringify(config)).not.toBeNull();
    }
    const tooMany = Array.from({ length: 21 }, () => ({ type: "text", body: { it: "x" } }));
    expect((await a.client.from("tiles").update({ config: { blocks: tooMany } }).eq("id", panelA)).error).not.toBeNull();
  });

  it("un secondo account non legge né modifica i blocchi del primo", async () => {
    const read = await b.client.from("tiles").select("config").eq("id", panelA);
    expect(read.data ?? []).toHaveLength(0);
    await b.client.from("tiles").update({ config: { blocks: [{ type: "text", body: { it: "preso" } }] } }).eq("id", panelA);
    const after = await adminClient().from("tiles").select("config").eq("id", panelA).single();
    expect(JSON.stringify(after.data?.config)).not.toContain("preso");
    expect(JSON.stringify(after.data?.config)).toContain("Anagrafe");
  });

  it("i visitatori vedono i blocchi solo dopo la pubblicazione", async () => {
    const draft = await anonClient().rpc("get_public_screen", { p_slug: slugA });
    expect(JSON.stringify(draft.data)).not.toContain("Anagrafe");
    expect((await a.client.from("profiles").update({ status: "published" }).eq("id", profileA)).error).toBeNull();
    const pub = await anonClient().rpc("get_public_screen", { p_slug: slugA });
    expect(JSON.stringify(pub.data)).toContain("Organico");
  });
});
