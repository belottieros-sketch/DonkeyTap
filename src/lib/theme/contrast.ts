/**
 * Contrasto dei colori secondo WCAG 2.2 (luminanza relativa). Serve a
 * correggere in automatico i colori scelti dal titolare quando il testo o
 * le icone diventerebbero illeggibili (CLAUDE.md, accessibilità).
 */

export type Rgb = { r: number; g: number; b: number };

const HEX = /^#([0-9a-f]{6})$/i;

export function parseHex(hex: string): Rgb {
  const match = HEX.exec(hex);
  if (!match?.[1]) throw new Error(`Colore non valido: ${hex}`);
  const n = Number.parseInt(match[1], 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function toHex({ r, g, b }: Rgb): string {
  const part = (v: number) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0");
  return `#${part(r)}${part(g)}${part(b)}`;
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = parseHex(hex);
  const channel = (v: number) => {
    const s = v / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(a: string, b: string): number {
  const la = relativeLuminance(a);
  const lb = relativeLuminance(b);
  const [hi, lo] = la > lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

function mix(a: string, b: string, amount: number): string {
  const x = parseHex(a);
  const y = parseHex(b);
  return toHex({
    r: x.r + (y.r - x.r) * amount,
    g: x.g + (y.g - x.g) * amount,
    b: x.b + (y.b - x.b) * amount,
  });
}

/** Livelli WCAG AA: testo normale 4,5:1, icone e testo grande 3:1. */
export const AA_TEXT = 4.5;
export const AA_GRAPHIC = 3;

/**
 * Restituisce `color` se ha contrasto sufficiente con `background`; altrimenti
 * lo scurisce (sfondo chiaro) o lo schiarisce (sfondo scuro) a piccoli passi,
 * mantenendo il più possibile la tinta scelta dal titolare.
 */
export function ensureContrast(color: string, background: string, minRatio = AA_TEXT): string {
  if (contrastRatio(color, background) >= minRatio) return color.toLowerCase();
  const target = relativeLuminance(background) > 0.18 ? "#000000" : "#ffffff";
  for (let step = 1; step <= 20; step++) {
    const candidate = mix(color, target, step / 20);
    if (contrastRatio(candidate, background) >= minRatio) return candidate;
  }
  return target;
}

/** Colore del simbolo sopra uno sfondo colorato: bianco o quasi nero. */
export const INK_LIGHT = "#ffffff";
export const INK_DARK = "#111827";

export function readableInk(background: string): string {
  return contrastRatio(INK_LIGHT, background) >= contrastRatio(INK_DARK, background)
    ? INK_LIGHT
    : INK_DARK;
}

/**
 * Sfondo e simbolo di un'icona: il simbolo è bianco o quasi nero; se nessuno
 * dei due raggiunge 3:1, lo sfondo viene corretto finché il simbolo si legge.
 */
export function tileColors(background: string): { background: string; ink: string } {
  const ink = readableInk(background);
  return { background: ensureContrast(background, ink, AA_GRAPHIC), ink };
}
