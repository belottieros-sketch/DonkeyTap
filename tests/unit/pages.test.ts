import { describe, expect, it } from "vitest";

import { firstPageSize, paginate } from "@/lib/screen/pages";

// T1.5: griglia 4×6 a pagine (docs/PIANO-GRAFICA.md, decisione 1).
describe("pagine della griglia di icone", () => {
  const items = (n: number) => Array.from({ length: n }, (_, i) => i);

  it("prima pagina: 16 icone sotto il riquadro, 12 se c'è anche l'avviso", () => {
    expect(firstPageSize(false)).toBe(16);
    expect(firstPageSize(true)).toBe(12);
  });

  it("le pagine successive hanno fino a 24 icone", () => {
    const pages = paginate(items(70), { hasNotice: false });
    expect(pages.map((p) => p.length)).toEqual([16, 24, 24, 6]);
    expect(pages.flat()).toEqual(items(70));
  });

  it("con l'avviso la prima pagina si accorcia", () => {
    expect(paginate(items(18), { hasNotice: true }).map((p) => p.length)).toEqual([12, 6]);
  });

  it("profilo vuoto: una sola pagina, senza icone", () => {
    expect(paginate([], { hasNotice: false })).toEqual([[]]);
  });

  it("esattamente una pagina piena: nessuna pagina vuota in più", () => {
    expect(paginate(items(16), { hasNotice: false })).toHaveLength(1);
    expect(paginate(items(40), { hasNotice: false }).map((p) => p.length)).toEqual([16, 24]);
  });
});
