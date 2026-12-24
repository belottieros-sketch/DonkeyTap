import { describe, expect, it } from "vitest";

import { firstPageSize, paginate } from "@/lib/screen/pages";

// T1.5: griglia 4×6 a pagine (docs/PIANO-GRAFICA.md, decisione 1).
describe("pagine della griglia di icone", () => {
  const items = (n: number) => Array.from({ length: n }, (_, i) => i);

  it("prima pagina: sempre 24 icone, con o senza avviso (decisione di Eros del 2026-12-24)", () => {
    expect(firstPageSize(false)).toBe(24);
    expect(firstPageSize(true)).toBe(24);
  });

  it("le pagine successive hanno fino a 24 icone", () => {
    const pages = paginate(items(70), { hasNotice: false });
    expect(pages.map((p) => p.length)).toEqual([24, 24, 22]);
    expect(pages.flat()).toEqual(items(70));
  });

  it("con l'avviso la prima pagina resta piena", () => {
    expect(paginate(items(30), { hasNotice: true }).map((p) => p.length)).toEqual([24, 6]);
  });

  it("profilo vuoto: una sola pagina, senza icone", () => {
    expect(paginate([], { hasNotice: false })).toEqual([[]]);
  });

  it("esattamente una pagina piena: nessuna pagina vuota in più", () => {
    expect(paginate(items(24), { hasNotice: false })).toHaveLength(1);
    expect(paginate(items(40), { hasNotice: false }).map((p) => p.length)).toEqual([24, 16]);
  });
});
