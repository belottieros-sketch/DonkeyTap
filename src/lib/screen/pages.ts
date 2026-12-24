/**
 * Pagine della griglia di icone (T1.5, docs/PIANO-GRAFICA.md, decisione 1).
 *
 * Griglia 4×6 da sfogliare di lato. Decisione di Eros del 2026-12-24: anche
 * la prima pagina ha 6 righe piene (24 icone), con il riquadro del profilo e
 * l'avviso sopra la griglia, perché una prima pagina mezza vuota non invita a
 * sfogliare. Su un telefono basso la prima pagina scorre un po' in verticale.
 */
export const COLUMNS = 4;
export const ROWS = 6;

/** Icone della prima pagina: sempre 6 righe, con o senza avviso. */
export function firstPageSize(hasNotice: boolean): number {
  void hasNotice;
  return ROWS * COLUMNS;
}

export function paginate<T>(items: readonly T[], { hasNotice }: { hasNotice: boolean }): T[][] {
  const first = firstPageSize(hasNotice);
  const rest = ROWS * COLUMNS;
  const pages: T[][] = [items.slice(0, first)];
  for (let start = first; start < items.length; start += rest) pages.push(items.slice(start, start + rest));
  return pages;
}
