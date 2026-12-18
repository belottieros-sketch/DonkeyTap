/**
 * Pagine della griglia di icone (T1.5, docs/PIANO-GRAFICA.md, decisione 1).
 *
 * Griglia 4×6 da sfogliare di lato. La prima pagina ha in alto il riquadro
 * del profilo (2 righe) e, se c'è, l'avviso (1 riga): restano 16 o 12 icone.
 * Le pagine successive ne hanno fino a 24.
 */
export const COLUMNS = 4;
export const ROWS = 6;
export const WIDGET_ROWS = 2;
export const NOTICE_ROWS = 1;

export function firstPageSize(hasNotice: boolean): number {
  return (ROWS - WIDGET_ROWS - (hasNotice ? NOTICE_ROWS : 0)) * COLUMNS;
}

export function paginate<T>(items: readonly T[], { hasNotice }: { hasNotice: boolean }): T[][] {
  const first = firstPageSize(hasNotice);
  const rest = ROWS * COLUMNS;
  const pages: T[][] = [items.slice(0, first)];
  for (let start = first; start < items.length; start += rest) pages.push(items.slice(start, start + rest));
  return pages;
}
