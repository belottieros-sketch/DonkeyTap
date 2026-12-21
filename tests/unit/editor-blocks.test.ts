import { describe, expect, it } from "vitest";

import { blockFromForm, mergeBlock, monthDay, moveBlock, putBlock, withBlocks } from "@/lib/editor/blocks";
import { applyDraft } from "@/lib/editor/draft";
import { mergeTileConfig, tileFromForm } from "@/lib/editor/tiles";
import { parsePublicScreen } from "@/lib/screen-data";
import type { Block } from "@/lib/tiles/blocks";

// T5 (C1): blocchi delle schede dall'editor del telefono. Stessi controlli
// dello schema condiviso e di public.is_valid_panel_blocks.

function form(values: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(values)) f.set(k, v);
  return f;
}

describe("blocchi dal modulo", () => {
  it("contatti: numeri normalizzati, righe vuote saltate, nota facoltativa", () => {
    const r = blockFromForm(
      "contacts",
      form({
        title: "Uffici",
        c1_label: "Anagrafe",
        c1_kind: "phone",
        c1_value: "+39 030 747 9207",
        c1_note: "Lun–Sab mattina",
        c2_label: "",
        c2_value: "",
        c3_label: "Emergenze",
        c3_kind: "phone",
        c3_value: "112",
        c4_label: "PEC",
        c4_kind: "email",
        c4_value: "Protocollo@Example.it",
      }),
      "it",
    );
    expect(r).toEqual({
      ok: true,
      block: {
        type: "contacts",
        title: { it: "Uffici" },
        items: [
          { label: { it: "Anagrafe" }, kind: "phone", value: "+390307479207", note: { it: "Lun–Sab mattina" } },
          { label: { it: "Emergenze" }, kind: "phone", value: "112" },
          { label: { it: "PEC" }, kind: "email", value: "protocollo@example.it" },
        ],
      },
    });
  });

  it("contatti: rifiuta numeri senza prefisso, link non sicuri, righe a metà, blocco vuoto", () => {
    expect(blockFromForm("contacts", form({ c1_label: "Anagrafe", c1_kind: "phone", c1_value: "030 7479207" }), "it")).toEqual({ ok: false, error: "errContact" });
    expect(blockFromForm("contacts", form({ c1_label: "Sito", c1_kind: "web", c1_value: "javascript:alert(1)" }), "it")).toEqual({ ok: false, error: "errContact" });
    expect(blockFromForm("contacts", form({ c1_label: "Anagrafe", c1_kind: "phone" }), "it")).toEqual({ ok: false, error: "errContact" });
    expect(blockFromForm("contacts", form({ title: "Vuoto" }), "it")).toEqual({ ok: false, error: "errContactsEmpty" });
  });

  it("orari: giorni senza fasce chiusi, periodo con date, periodi vuoti saltati", () => {
    const r = blockFromForm(
      "hours",
      form({
        p1_label: "Estate",
        p1_from_day: "1",
        p1_from_month: "4",
        p1_to_day: "30",
        p1_to_month: "9",
        p1_mon_1_from: "15:00",
        p1_mon_1_to: "19:00",
        p1_sat_1_from: "09:00",
        p1_sat_1_to: "12:00",
        p1_sat_2_from: "15:00",
        p1_sat_2_to: "19:00",
        p2_label: "Inverno (vuoto)",
      }),
      "it",
    );
    expect(r.ok).toBe(true);
    if (!r.ok || r.block.type !== "hours") return;
    expect(r.block.periods).toHaveLength(1);
    expect(r.block.periods[0]).toMatchObject({ label: { it: "Estate" }, from: "04-01", to: "09-30" });
    expect(r.block.periods[0].days).toMatchObject({ mon: [["15:00", "19:00"]], tue: [], sat: [["09:00", "12:00"], ["15:00", "19:00"]], sun: [] });
  });

  it("orari: rifiuta fasce a metà o uguali, date a metà o impossibili, nessun orario", () => {
    expect(blockFromForm("hours", form({ p1_mon_1_from: "08:30" }), "it")).toEqual({ ok: false, error: "errRange" });
    expect(blockFromForm("hours", form({ p1_mon_1_from: "08:30", p1_mon_1_to: "08:30" }), "it")).toEqual({ ok: false, error: "errRange" });
    expect(blockFromForm("hours", form({ p1_from_day: "1", p1_from_month: "4", p1_mon_1_from: "08:30", p1_mon_1_to: "12:00" }), "it")).toEqual({
      ok: false,
      error: "errPeriodDates",
    });
    expect(
      blockFromForm("hours", form({ p1_from_day: "31", p1_from_month: "2", p1_to_day: "1", p1_to_month: "3", p1_mon_1_from: "08:30", p1_mon_1_to: "12:00" }), "it"),
    ).toEqual({ ok: false, error: "errPeriodDates" });
    expect(blockFromForm("hours", form({ p1_label: "Solo nome" }), "it")).toEqual({ ok: false, error: "errHoursEmpty" });
    expect(monthDay("29", "2")).toBe("02-29");
    expect(monthDay("", "")).toBeNull();
  });

  it("calendario, elenco, avviso e testo", () => {
    expect(
      blockFromForm("weekly", form({ w1_day: "mon", w1_label: "Organico", w1_color: "brown", w2_day: "wed", w2_label: "Secco", w2_color: "", w3_label: "" }), "it"),
    ).toEqual({
      ok: true,
      block: { type: "weekly", items: [{ day: "mon", label: { it: "Organico" }, color: "brown" }, { day: "wed", label: { it: "Secco" } }] },
    });
    expect(blockFromForm("weekly", form({ w1_day: "mon" }), "it")).toEqual({ ok: false, error: "errWeeklyEmpty" });
    expect(blockFromForm("list", form({ items: "- Vetro\r\n\r\n• Carta\n  Plastica  " }), "it")).toEqual({
      ok: true,
      block: { type: "list", items: [{ it: "Vetro" }, { it: "Carta" }, { it: "Plastica" }] },
    });
    expect(blockFromForm("list", form({ items: Array.from({ length: 31 }, (_, i) => `v${i}`).join("\n") }), "it")).toEqual({ ok: false, error: "errList" });
    expect(blockFromForm("notice", form({ body: "Chiuso a Ferragosto", tone: "warning" }), "it")).toEqual({
      ok: true,
      block: { type: "notice", body: { it: "Chiuso a Ferragosto" }, tone: "warning" },
    });
    expect(blockFromForm("notice", form({ body: "x", tone: "altro" }), "it")).toMatchObject({ ok: true, block: { tone: "info" } });
    expect(blockFromForm("text", form({ body: "  " }), "it")).toEqual({ ok: false, error: "errBodyRequired" });
    expect(blockFromForm("text", form({ title: "x".repeat(61), body: "ok" }), "it")).toEqual({ ok: false, error: "errTitle" });
  });

  it("C4: codici d'accesso, righe vuote saltate, righe a metà rifiutate", () => {
    expect(
      blockFromForm("code", form({ title: "Codici", k1_label: "Cassetta delle chiavi", k1_value: "4821", k2_label: "", k2_value: "", k3_label: "Portone", k3_value: "A 12#" }), "it"),
    ).toEqual({
      ok: true,
      block: {
        type: "code",
        title: { it: "Codici" },
        items: [
          { label: { it: "Cassetta delle chiavi" }, value: "4821" },
          { label: { it: "Portone" }, value: "A 12#" },
        ],
      },
    });
    expect(blockFromForm("code", form({ k1_label: "Porta" }), "it")).toEqual({ ok: false, error: "errCode" });
    expect(blockFromForm("code", form({ k1_value: "1234" }), "it")).toEqual({ ok: false, error: "errCode" });
    expect(blockFromForm("code", form({}), "it")).toEqual({ ok: false, error: "errCode" });
    expect(blockFromForm("code", form({ k1_label: "Porta", k1_value: "x".repeat(41) }), "it")).toEqual({ ok: false, error: "errTooLong" });
  });
});

describe("elenco dei blocchi", () => {
  const a: Block = { type: "text", title: { it: "A", en: "A-en" }, body: { it: "uno", en: "one" } };
  const b: Block = { type: "list", items: [{ it: "Vetro", en: "Glass" }, { it: "Carta", en: "Paper" }] };

  it("salvando tiene le traduzioni allo stesso posto; un tipo diverso le perde", () => {
    expect(mergeBlock({ type: "text", title: { it: "A2" }, body: { it: "due" } }, a, "it")).toEqual({
      type: "text",
      title: { it: "A2", en: "A-en" },
      body: { it: "due", en: "one" },
    });
    expect(mergeBlock({ type: "list", items: [{ it: "Vetro!" }, { it: "Lattine" }, { it: "Nuova" }] }, b, "it")).toEqual({
      type: "list",
      items: [{ it: "Vetro!", en: "Glass" }, { it: "Lattine", en: "Paper" }, { it: "Nuova" }],
    });
    expect(mergeBlock({ type: "notice", body: { it: "x" }, tone: "info" }, a, "it")).toEqual({ type: "notice", body: { it: "x" }, tone: "info" });
  });

  it("aggiunge in fondo, sostituisce, sposta, al massimo 20", () => {
    expect(putBlock([a], null, b, "it")).toEqual([a, b]);
    expect(putBlock([a, b], 5, b, "it")).toBeNull();
    expect(putBlock(Array.from({ length: 20 }, () => a), null, b, "it")).toBeNull();
    expect(moveBlock([a, b], 1, "up")).toEqual([b, a]);
    expect(moveBlock([a, b], 0, "up")).toEqual([a, b]);
    expect(withBlocks({ body: { it: "x" }, blocks: [a] }, [])).toEqual({ body: { it: "x" } });
    expect(withBlocks({ buttons: [] }, [a])).toEqual({ buttons: [], blocks: [a] });
  });
});

describe("scheda: testo facoltativo e blocchi conservati", () => {
  it("una scheda nuova può nascere senza testo; salvando l'icona i blocchi restano", () => {
    const r = tileFromForm("panel", form({ label: "Raccolta rifiuti", body: "" }), "it", []);
    expect(r).toEqual({ ok: true, tile: { type: "panel", service: null, icon: "scroll-text", label: "Raccolta rifiuti", inActionBar: false, config: {} } });
    if (!r.ok) return;
    const blocks = [{ type: "text", body: { it: "x" } }];
    expect(mergeTileConfig(r.tile, { body: { it: "vecchio" }, blocks }, "it")).toEqual({ blocks });
    expect(mergeTileConfig(r.tile, { body: { it: "vecchio", en: "old" }, blocks }, "it")).toEqual({ body: { en: "old" }, blocks });
  });

  it("anteprima dal vivo: il blocco scritto compare nella scheda aperta", () => {
    const screen = parsePublicScreen({
      status: "ok",
      profile: {
        slug: "comune-prova",
        type: "municipality",
        category: null,
        name: { it: "Comune di Prova" },
        tagline: {},
        logo: null,
        theme: { key: "mare", accent: "#0e7490", tile_shape: "rounded" },
        background: null,
        default_language: "it",
        languages: ["it"],
        opening_hours: null,
        timezone: "Europe/Rome",
        verified: false,
        founder: false,
        bar: { save: true, share: true },
        showcase: null,
      },
      screen: { id: "00000000-0000-4000-8000-000000000100", notice: null, noindex: true },
      tiles: [
        {
          id: "00000000-0000-4000-8000-000000000002",
          type: "panel",
          label: { it: "Rifiuti" },
          icon: "recycle",
          color: null,
          config: { blocks: [{ type: "text", body: { it: "Primo" } }] },
          in_action_bar: false,
          service: null,
        },
      ],
    });
    if (screen.status !== "ok") throw new Error("schermata di prova non valida");
    const source = { mode: "block" as const, tileId: "00000000-0000-4000-8000-000000000002", index: null, type: "list" as const };
    const options = { lang: "it" as const, look: { backgrounds: [], themes: [] }, services: [] };
    const { panelTile } = applyDraft(screen, source, form({ items: "Vetro\nCarta" }), options);
    expect(panelTile?.action).toMatchObject({ kind: "panel", blocks: [{ type: "text" }, { type: "list", items: [{ it: "Vetro" }, { it: "Carta" }] }] });
    // Campi non ancora validi: la scheda resta com'era.
    const empty = applyDraft(screen, source, form({ items: "" }), options);
    expect(empty.panelTile?.action).toMatchObject({ kind: "panel", blocks: [{ type: "text" }] });
  });
});
