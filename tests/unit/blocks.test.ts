import { describe, expect, it } from "vitest";

import { activePeriodIndex, blocksSchema, fillHiddenCodes, hasCodeBlocks, contactItemHref, displayPhone, groupDays, localWeekday, periodCovers } from "@/lib/tiles/blocks";
import { tileConfigSchemas } from "@/lib/tiles/links";

// T5: schede a blocchi. Stesse regole di public.is_valid_panel_blocks.

const ok = (blocks: unknown) => blocksSchema.safeParse(blocks).success;

describe("blocchi: validazione", () => {
  it("accetta i sei tipi con i campi giusti", () => {
    expect(
      ok([
        { type: "contacts", title: { it: "Uffici" }, items: [{ label: { it: "Emergenze" }, kind: "phone", value: "112" }] },
        { type: "hours", periods: [{ label: { it: "Estate" }, from: "04-01", to: "09-30", days: { mon: [["15:00", "19:00"]], sun: [] } }] },
        { type: "weekly", items: [{ day: "mon", label: { it: "Organico" }, color: "brown" }] },
        { type: "list", items: [{ it: "Vetro" }, { it: "Carta" }] },
        { type: "notice", body: { it: "Nei festivi la raccolta può spostarsi" }, tone: "warning" },
        { type: "text", body: { it: "Testo libero" } },
      ]),
    ).toBe(true);
  });

  it("rifiuta link non ammessi, orari sbagliati, periodi a metà, tipi sconosciuti", () => {
    expect(ok([{ type: "contacts", items: [{ label: { it: "x" }, kind: "phone", value: "javascript:alert(1)" }] }])).toBe(false);
    expect(ok([{ type: "contacts", items: [{ label: { it: "x" }, kind: "web", value: "http://non-sicuro.it" }] }])).toBe(false);
    expect(ok([{ type: "hours", periods: [{ days: { mon: [["8:30", "12:30"]] } }] }])).toBe(false);
    expect(ok([{ type: "hours", periods: [{ days: { mon: [["12:30", "12:30"]] } }] }])).toBe(false);
    expect(ok([{ type: "hours", periods: [{ from: "04-01", days: { mon: [["08:30", "12:30"]] } }] }])).toBe(false);
    expect(ok([{ type: "hours", periods: [{ days: {} }] }])).toBe(false);
    expect(ok([{ type: "weekly", items: [{ day: "mon", label: { it: "x" }, color: "pink" }] }])).toBe(false);
    expect(ok([{ type: "list", items: [] }])).toBe(false);
    expect(ok([{ type: "notice", body: { it: "x" } }])).toBe(false);
    expect(ok([{ type: "html", body: "<b>x</b>" }])).toBe(false);
    expect(ok([{ type: "text", body: { xx: "lingua sconosciuta" } }])).toBe(false);
    expect(ok([])).toBe(false);
    expect(ok(Array.from({ length: 21 }, () => ({ type: "text", body: { it: "x" } })))).toBe(false);
  });

  it("una scheda ha il testo o i blocchi", () => {
    expect(tileConfigSchemas.panel.safeParse({ body: { it: "ciao" } }).success).toBe(true);
    expect(tileConfigSchemas.panel.safeParse({ blocks: [{ type: "text", body: { it: "x" } }] }).success).toBe(true);
    // Una scheda appena creata può essere vuota (migrazione …_t5_panel_optional_content).
    expect(tileConfigSchemas.panel.safeParse({ body: {} }).success).toBe(true);
    expect(tileConfigSchemas.panel.safeParse({}).success).toBe(true);
    expect(tileConfigSchemas.panel.safeParse({ blocks: [] }).success).toBe(false);
  });

  it("link dei contatti", () => {
    expect(contactItemHref({ kind: "phone", value: "+390307479200" })).toBe("tel:+390307479200");
    expect(contactItemHref({ kind: "whatsapp", value: "+34600000000" })).toBe("https://wa.me/34600000000");
    expect(contactItemHref({ kind: "email", value: "a@b.it" })).toBe("mailto:a@b.it");
  });
});

describe("blocchi: codici d'accesso (C4)", () => {
  it("nome e codice, al massimo 10 righe, niente caratteri di controllo", () => {
    expect(ok([{ type: "code", items: [{ label: { it: "Cassetta" }, value: "4821" }] }])).toBe(true);
    expect(ok([{ type: "code", items: [] }])).toBe(false);
    expect(ok([{ type: "code", items: [{ label: { it: "Cassetta" }, value: "48\n21" }] }])).toBe(false);
    expect(ok([{ type: "code", items: [{ label: { it: "Cassetta" }, value: "x".repeat(41) }] }])).toBe(false);
    expect(ok([{ type: "code", items: Array.from({ length: 11 }, () => ({ label: { it: "x" }, value: "1" })) }])).toBe(false);
  });

  it("con il PIN i codici arrivano senza valore e la scheda resta valida", () => {
    const hidden = { blocks: [{ type: "code", items: [{ label: { it: "Cassetta" } }] }, { type: "text", body: { it: "Ciao" } }] };
    const filled = fillHiddenCodes(hidden) as { blocks: { items?: { value?: string }[] }[] };
    expect(filled.blocks[0].items?.[0].value).toBe("");
    expect(tileConfigSchemas.panel.safeParse(filled).success).toBe(true);
    expect(hasCodeBlocks(tileConfigSchemas.panel.parse(filled).blocks)).toBe(true);
    expect(hasCodeBlocks([{ type: "text", body: { it: "x" } }])).toBe(false);
  });
});

describe("blocchi: periodi e giorni", () => {
  it("periodi nello stesso anno e a cavallo dell'anno", () => {
    const summer = { from: "04-01", to: "09-30" };
    const winter = { from: "10-01", to: "03-31" };
    expect(periodCovers(summer, "06-15")).toBe(true);
    expect(periodCovers(summer, "10-01")).toBe(false);
    expect(periodCovers(winter, "12-25")).toBe(true);
    expect(periodCovers(winter, "01-10")).toBe(true);
    expect(periodCovers(winter, "04-01")).toBe(false);
    expect(periodCovers({}, "07-07")).toBe(true);
  });

  it("periodo in corso nel fuso dell'organizzazione", () => {
    const periods = [
      { from: "04-01", to: "09-30" },
      { from: "10-01", to: "03-31" },
    ];
    // 30 settembre alle 23:30 UTC = 1° ottobre a Roma: è già inverno.
    expect(activePeriodIndex(periods, "Europe/Rome", new Date("2026-09-30T23:30:00Z"))).toBe(1);
    expect(activePeriodIndex(periods, "Atlantic/Canary", new Date("2026-09-30T22:30:00Z"))).toBe(0);
    expect(activePeriodIndex([{ from: "06-01", to: "06-30" }], "Europe/Rome", new Date("2026-01-01T12:00:00Z"))).toBeNull();
  });

  it("oggi nel fuso giusto", () => {
    // Domenica 22:30 UTC = lunedì a Roma (UTC+1 in inverno).
    expect(localWeekday(new Date("2026-12-27T23:30:00Z"), "Europe/Rome")).toBe("mon");
    expect(localWeekday(new Date("2026-12-27T23:30:00Z"), "Atlantic/Canary")).toBe("sun");
  });

  it("raggruppa i giorni consecutivi con gli stessi orari", () => {
    const am: [string, string][] = [["08:30", "12:30"]];
    expect(groupDays({ mon: am, tue: am, wed: am, fri: am, sat: [] })).toEqual([
      { from: "mon", to: "wed", ranges: am },
      { from: "fri", to: "fri", ranges: am },
      { from: "sat", to: "sat", ranges: [] },
    ]);
  });
});

describe("blocchi: numeri leggibili", () => {
  it("separa il prefisso internazionale e, in Italia e Spagna, il resto", () => {
    expect(displayPhone("+390307479207")).toBe("+39 030 7479207");
    expect(displayPhone("+390212345678")).toBe("+39 02 12345678");
    expect(displayPhone("+393346744150")).toBe("+39 334 6744150");
    expect(displayPhone("+34603292153")).toBe("+34 603 292 153");
    expect(displayPhone("+41441234567")).toBe("+41 441234567");
    expect(displayPhone("112")).toBe("112");
  });
});
