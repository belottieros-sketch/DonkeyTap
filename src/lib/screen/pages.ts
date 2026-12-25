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

/** Posto di un'icona nella sua pagina: colonna e riga partono da 1 (CSS grid). */
export type Slot = { index: number; col: number; row: number; size: 1 | 2 };

/**
 * Pagine con icone di due misure (T7, L2): normali 1×1 e grandi 2×2. Ogni
 * icona va nel primo posto libero della pagina, nell'ordine del titolare
 * (come `grid-auto-flow: dense`); se non c'è posto passa alla pagina dopo.
 * Le posizioni sono esplicite, così la griglia non dipende dal browser.
 */
export function layoutPages(sizes: readonly (1 | 2)[], { first = ROWS, rest = ROWS }: { first?: number; rest?: number } = {}): Slot[][] {
  const pages: Slot[][] = [];
  let rows = first;
  let used: boolean[][] = [];
  let page: Slot[] = [];
  const free = (r: number, c: number, size: number) => {
    if (c + size > COLUMNS || r + size > rows) return false;
    for (let y = r; y < r + size; y++) for (let x = c; x < c + size; x++) if (used[y]?.[x]) return false;
    return true;
  };
  const place = (index: number, size: 1 | 2): boolean => {
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < COLUMNS; c++) {
        if (!free(r, c, size)) continue;
        for (let y = r; y < r + size; y++) for (let x = c; x < c + size; x++) (used[y] ??= [])[x] = true;
        page.push({ index, col: c + 1, row: r + 1, size });
        return true;
      }
    }
    return false;
  };
  sizes.forEach((raw, index) => {
    const size = rows < 2 ? 1 : raw;
    if (place(index, size)) return;
    pages.push(page);
    page = [];
    used = [];
    rows = rest;
    place(index, rows < 2 ? 1 : size);
  });
  pages.push(page);
  return pages;
}

/** Righe occupate davvero da una pagina. */
export function usedRows(page: readonly Slot[]): number {
  return page.reduce((max, s) => Math.max(max, s.row + s.size - 1), 0);
}
