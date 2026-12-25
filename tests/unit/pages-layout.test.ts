import { describe, expect, it } from "vitest";

import { layoutPages, paginate, usedRows } from "@/lib/screen/pages";

// T7, L2: icone grandi 2×2 nella griglia di 4 colonne, pagine per posti.
describe("layoutPages", () => {
  it("con sole icone normali dà le stesse pagine di paginate", () => {
    const sizes = Array.from({ length: 30 }, () => 1 as const);
    const pages = layoutPages(sizes, { first: 6, rest: 6 });
    expect(pages.map((p) => p.length)).toEqual(paginate(sizes, { first: 6, rest: 6 }).map((p) => p.length));
    expect(pages[0]?.[5]).toEqual({ index: 5, col: 2, row: 2, size: 1 });
  });

  it("un'icona grande occupa 4 posti e le altre riempiono i buchi", () => {
    const pages = layoutPages([1, 2, 1, 1, 1, 1], { first: 6 });
    expect(pages).toHaveLength(1);
    expect(pages[0]).toEqual([
      { index: 0, col: 1, row: 1, size: 1 },
      { index: 1, col: 2, row: 1, size: 2 },
      { index: 2, col: 4, row: 1, size: 1 },
      { index: 3, col: 1, row: 2, size: 1 },
      { index: 4, col: 4, row: 2, size: 1 },
      { index: 5, col: 1, row: 3, size: 1 },
    ]);
    expect(usedRows(pages[0]!)).toBe(3);
  });

  it("se l'icona grande non sta più nella pagina passa alla successiva", () => {
    const sizes: (1 | 2)[] = [...Array.from({ length: 21 }, () => 1 as const), 2, 1];
    const pages = layoutPages(sizes, { first: 6, rest: 5 });
    // L'ordine del titolare vale anche tra le pagine: niente icone che tornano indietro.
    expect(pages[0]).toHaveLength(21);
    expect(pages[1]).toEqual([
      { index: 21, col: 1, row: 1, size: 2 },
      { index: 22, col: 3, row: 1, size: 1 },
    ]);
  });
});
