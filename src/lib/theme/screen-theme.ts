import { AA_TEXT, ensureContrast, readableInk } from "./contrast";

export type TileShape = "rounded" | "circle" | "square";

/** Colori neutri della schermata, uguali per tutti i temi. */
export const SURFACES = {
  light: { background: "#f5f6f8", surface: "#ffffff", text: "#111827", muted: "#4b5563", line: "#e5e7eb" },
  dark: { background: "#0b0f14", surface: "#161b22", text: "#f3f4f6", muted: "#a1a1aa", line: "#27303b" },
} as const;

/** Colori di stato (aperto/chiuso), già verificati a 4,5:1 sugli sfondi. */
const STATUS = {
  light: { open: "#047857", closed: "#b91c1c" },
  dark: { open: "#34d399", closed: "#f87171" },
} as const;

type Mode = keyof typeof SURFACES;

function modeVariables(accent: string, mode: Mode): Record<string, string> {
  const s = SURFACES[mode];
  // Colore del titolare usato come testo: corretto sullo sfondo e sulle superfici.
  const accentText = ensureContrast(ensureContrast(accent, s.background, AA_TEXT), s.surface, AA_TEXT);
  return {
    "--dt-bg": s.background,
    "--dt-surface": s.surface,
    "--dt-text": s.text,
    "--dt-muted": s.muted,
    "--dt-line": s.line,
    "--dt-accent": accent,
    "--dt-accent-ink": readableInk(accent),
    "--dt-accent-text": accentText,
    "--dt-open": STATUS[mode].open,
    "--dt-closed": STATUS[mode].closed,
  };
}

const SHAPE_RADIUS: Record<TileShape, string> = {
  rounded: "28%",
  circle: "50%",
  square: "14%",
};

/**
 * Variabili CSS del tema di un profilo, per tema chiaro e scuro.
 * Restituisce il CSS da applicare al contenitore con il selettore dato.
 */
export function screenThemeCss(selector: string, accent: string, shape: TileShape): string {
  const block = (vars: Record<string, string>) =>
    Object.entries(vars)
      .map(([k, v]) => `${k}:${v};`)
      .join("");
  const radius = `--dt-tile-radius:${SHAPE_RADIUS[shape]};`;
  return [
    `${selector}{${block(modeVariables(accent, "light"))}${radius}}`,
    `@media (prefers-color-scheme: dark){${selector}{${block(modeVariables(accent, "dark"))}}}`,
  ].join("");
}

export { modeVariables as themeVariablesForTest };
