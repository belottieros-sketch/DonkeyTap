import { describe, expect, it } from "vitest";

import { BASE_LANG, SITE_PAGES, sitePath } from "../../src/lib/site/routes";
import { adminClient } from "./helpers";

// Ogni pagina del sito in inglese sta alla radice (donkeytap.com/hotels):
// il suo indirizzo deve essere riservato, così nessun cliente lo prende come
// nome della sua pagina (CLAUDE.md, «Indirizzi»).
describe("indirizzi del sito riservati", () => {
  it("ogni pagina inglese alla radice è in reserved_slugs", async () => {
    const roots = SITE_PAGES.map((page) => sitePath(BASE_LANG, page).slice(1)).filter(Boolean);
    const { data, error } = await adminClient().from("reserved_slugs").select("slug").in("slug", roots);
    expect(error).toBeNull();
    const reserved = new Set((data ?? []).map((row: { slug: string }) => row.slug));
    expect(roots.filter((slug) => !reserved.has(slug))).toEqual([]);
  });
});
