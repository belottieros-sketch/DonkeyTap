import { describe, expect, it } from "vitest";

import { adminClient } from "./helpers";

// Numeri brevi (richiesta di Eros del 2026-12-21, pagina di un Comune): il
// database accetta 112, 118, 1522… per Chiama e per i pulsanti delle schede,
// non per WhatsApp. Stessa regola di src/lib/tiles/links.ts.
describe("numeri brevi nel database", () => {
  const tile = async (kind: string, value: string) =>
    (await adminClient().rpc("is_valid_tile_config", { tile_type: "contact", config: { kind, value } })).data;
  const button = async (value: string) => (await adminClient().rpc("is_allowed_button_href", { value })).data;

  it("Chiama accetta internazionali e brevi, WhatsApp solo internazionali", async () => {
    expect(await tile("phone", "112")).toBe(true);
    expect(await tile("phone", "116117")).toBe(true);
    expect(await tile("phone", "+390301234567")).toBe(true);
    expect(await tile("phone", "12")).toBe(false);
    expect(await tile("phone", "0112")).toBe(false);
    expect(await tile("phone", "1234567")).toBe(false);
    expect(await tile("whatsapp", "112")).toBe(false);
  });

  it("i pulsanti delle schede accettano tel: con numeri brevi", async () => {
    expect(await button("tel:118")).toBe(true);
    expect(await button("tel:+390301234567")).toBe(true);
    expect(await button("tel:12")).toBe(false);
    expect(await button("tel:javascript")).toBe(false);
  });
});
