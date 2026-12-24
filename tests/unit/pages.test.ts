import { describe, expect, it } from "vitest";

import { firstPageSize, paginate, rowsThatFit } from "@/lib/screen/pages";

// T1.5: griglia a 4 colonne a pagine (docs/PIANO-GRAFICA.md, decisione 1);
// 6 righe, oppure 5 se 6 non ci stanno (decisioni di Eros del 2026-12-24).
describe("pagine della griglia di icone", () => {
  const items = (n: number) => Array.from({ length: n }, (_, i) => i);

  it("prima pagina: 24 icone con 6 righe, 20 con 5", () => {
    expect(firstPageSize()).toBe(24);
    expect(firstPageSize(5)).toBe(20);
  });

  it("6 righe se ci stanno, altrimenti quante ne stanno, mai meno di 3", () => {
    expect(rowsThatFit(8)).toBe(6);
    expect(rowsThatFit(6)).toBe(6);
    expect(rowsThatFit(5)).toBe(5);
    expect(rowsThatFit(4)).toBe(4);
    expect(rowsThatFit(1)).toBe(3);
  });

  it("le pagine successive hanno fino a 24 icone", () => {
    const pages = paginate(items(70));
    expect(pages.map((p) => p.length)).toEqual([24, 24, 22]);
    expect(pages.flat()).toEqual(items(70));
  });

  it("con 5 righe la prima pagina ha 20 icone e nessuna si perde", () => {
    const pages = paginate(items(50), { first: 5, rest: 6 });
    expect(pages.map((p) => p.length)).toEqual([20, 24, 6]);
    expect(pages.flat()).toEqual(items(50));
    expect(paginate(items(50), { first: 5, rest: 5 }).map((p) => p.length)).toEqual([20, 20, 10]);
  });

  it("profilo vuoto: una sola pagina, senza icone", () => {
    expect(paginate([])).toEqual([[]]);
  });

  it("esattamente una pagina piena: nessuna pagina vuota in più", () => {
    expect(paginate(items(24))).toHaveLength(1);
    expect(paginate(items(40)).map((p) => p.length)).toEqual([24, 16]);
  });
});
