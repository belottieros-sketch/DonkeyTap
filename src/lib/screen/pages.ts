/**
 * Pagine della griglia di icone (T1.5, docs/PIANO-GRAFICA.md, decisione 1).
 *
 * Griglia di 4 colonne da sfogliare di lato. Decisioni di Eros del 2026-12-24:
 * la prima pagina ha 6 righe piene sotto il riquadro del profilo; se sullo
 * schermo 6 righe non ci stanno, la pagina ne ha 5 (e sui telefoni più bassi
 * meno ancora, mai sotto 3), così niente scorre in verticale e il marchio
 * resta sempre in vista. Le righe le sceglie il telefono di chi guarda
 * (PageScroller); il server parte da 6.
 */
export const COLUMNS = 4;
export const ROWS = 6;
export const MIN_ROWS = 3;

/** Icone della prima pagina. */
export function firstPageSize(rows: number = ROWS): number {
  return rows * COLUMNS;
}

/** Righe da usare: quante ne stanno, al massimo 6 e mai meno di 3. */
export function rowsThatFit(fit: number): number {
  return Math.max(MIN_ROWS, Math.min(ROWS, fit));
}

/** Divide le icone: la prima pagina con `first` righe, le altre con `rest`. */
export function paginate<T>(items: readonly T[], { first = ROWS, rest = ROWS }: { first?: number; rest?: number } = {}): T[][] {
  const firstSize = first * COLUMNS;
  const restSize = rest * COLUMNS;
  const pages: T[][] = [items.slice(0, firstSize)];
  for (let start = firstSize; start < items.length; start += restSize) pages.push(items.slice(start, start + restSize));
  return pages;
}
