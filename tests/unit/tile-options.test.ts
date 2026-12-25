import { describe, expect, it } from "vitest";

import { reorderSiblings, tileOptionsFromForm, treeOrder, utcToZoned, zonedToUtc } from "@/lib/editor/tile-options";

const F = "11111111-1111-4111-8111-111111111111";
const form = (values: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
};
const base = { type: "link", folders: [F], timeZone: "Atlantic/Canary", scheduling: true };

// T7: opzioni dell'icona dall'editor (L1, L2, L4, L5).
describe("tileOptionsFromForm", () => {
  it("L1, L2, L4: cartella, evidenza e avviso", () => {
    const r = tileOptionsFromForm(form({ parent_id: F, highlight: "pulse", content_warning: "sensitive" }), base);
    expect(r).toEqual({ ok: true, options: { parentId: F, highlight: "pulse", warning: "sensitive", showFrom: null, showUntil: null, pin: undefined } });
    expect(tileOptionsFromForm(form({ parent_id: "22222222-2222-4222-8222-222222222222" }), base)).toEqual({ ok: false, error: "errFolder" });
    expect(tileOptionsFromForm(form({ parent_id: F, highlight: "large" }), base)).toEqual({ ok: false, error: "errHighlight" });
    // Una cartella non va dentro un'altra: il campo si ignora.
    const folder = tileOptionsFromForm(form({ parent_id: F }), { ...base, type: "folder" });
    expect(folder.ok && folder.options.parentId).toBeNull();
  });

  it("L5: date nel fuso dell'organizzazione, solo con il modulo", () => {
    const r = tileOptionsFromForm(form({ show_from: "2026-12-24T20:00", show_until: "2026-12-26T08:00" }), base);
    expect(r.ok && r.options.showFrom).toBe("2026-12-24T20:00:00.000Z");
    expect(tileOptionsFromForm(form({ show_from: "2026-12-26T08:00", show_until: "2026-12-24T20:00" }), base)).toEqual({ ok: false, error: "errSchedule" });
    const off = tileOptionsFromForm(form({ show_from: "2026-12-24T20:00" }), { ...base, scheduling: false });
    expect(off.ok && off.options.showFrom).toBeUndefined();
  });

  it("L4: codice solo per link, file e video; vuoto = invariato, «togli» = nessun codice", () => {
    expect(tileOptionsFromForm(form({ tile_pin: "Rosa2027" }), base)).toMatchObject({ ok: true, options: { pin: "Rosa2027" } });
    expect(tileOptionsFromForm(form({ tile_pin: "ab" }), base)).toEqual({ ok: false, error: "errPin" });
    expect(tileOptionsFromForm(form({}), base)).toMatchObject({ options: { pin: undefined } });
    expect(tileOptionsFromForm(form({ tile_pin_remove: "on" }), base)).toMatchObject({ options: { pin: "" } });
    expect(tileOptionsFromForm(form({ tile_pin: "Rosa2027" }), { ...base, type: "panel" })).toMatchObject({ options: { pin: undefined } });
  });
});

describe("fusi orari", () => {
  it("Canarie d'estate (UTC+1) e Zurigo d'inverno (UTC+1), andata e ritorno", () => {
    expect(zonedToUtc("2027-07-01T10:00", "Atlantic/Canary")).toBe("2027-07-01T09:00:00.000Z");
    expect(zonedToUtc("2027-01-15T10:00", "Europe/Zurich")).toBe("2027-01-15T09:00:00.000Z");
    expect(utcToZoned("2027-07-01T09:00:00.000Z", "Atlantic/Canary")).toBe("2027-07-01T10:00");
    expect(zonedToUtc("31/12/2026", "Atlantic/Canary")).toBeNull();
  });
});

describe("ordine nell'editor", () => {
  const items = [
    { id: "a", parent_id: null },
    { id: "f", parent_id: null },
    { id: "c1", parent_id: "f" },
    { id: "b", parent_id: null },
    { id: "c2", parent_id: "f" },
  ];
  it("sposta solo tra icone dello stesso livello", () => {
    expect(reorderSiblings(items, "b", "up").map((i) => i.id)).toEqual(["a", "b", "c1", "f", "c2"]);
    expect(reorderSiblings(items, "c2", "up").map((i) => i.id)).toEqual(["a", "f", "c2", "b", "c1"]);
    expect(reorderSiblings(items, "a", "up")).toBe(items);
  });
  it("le icone della cartella stanno sotto la cartella", () => {
    expect(treeOrder(items).map((i) => `${i.depth}${i.id}`)).toEqual(["0a", "0f", "1c1", "1c2", "0b"]);
  });
});
