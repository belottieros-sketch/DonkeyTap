import { readFile } from "node:fs/promises";
import path from "node:path";

import fontkit from "@pdf-lib/fontkit";

import type { TextRenderer, Weight } from "./qr-card";

/*
 * Font dei file da stampare (T3): Inter (licenza OFL, assets/fonts/), Medium
 * e Bold, con latino e cirillico. Lo stesso file serve a misurare i testi,
 * a trasformarli in tracciati negli SVG e a scriverli nel PDF.
 */

export type CardFonts = { bytes: Record<Weight, Uint8Array>; render: TextRenderer };

type GlyphPath = { scale(x: number, y: number): GlyphPath; translate(x: number, y: number): GlyphPath; toSVG(): string };
type Run = { glyphs: { path: GlyphPath }[]; positions: { xAdvance: number; xOffset: number; yOffset: number }[]; advanceWidth: number };
type Font = { unitsPerEm: number; layout(text: string): Run };

const FILES: Record<Weight, string> = { medium: "Inter-Medium.ttf", bold: "Inter-Bold.ttf" };
let cached: Promise<CardFonts> | null = null;

export function loadCardFonts(): Promise<CardFonts> {
  cached ??= load().catch((error: unknown) => {
    cached = null;
    throw error;
  });
  return cached;
}

async function load(): Promise<CardFonts> {
  const dir = path.join(process.cwd(), "assets", "fonts");
  const [medium, bold] = await Promise.all([readFile(path.join(dir, FILES.medium)), readFile(path.join(dir, FILES.bold))]);
  const bytes = { medium: new Uint8Array(medium), bold: new Uint8Array(bold) };
  const fonts = { medium: fontkit.create(bytes.medium) as unknown as Font, bold: fontkit.create(bytes.bold) as unknown as Font };

  return {
    bytes,
    render: {
      measure(text, size, weight) {
        const font = fonts[weight];
        return (font.layout(text).advanceWidth * size) / font.unitsPerEm;
      },
      outline(text, size, weight, x, baseline) {
        const font = fonts[weight];
        const scale = size / font.unitsPerEm;
        const run = font.layout(text);
        let pen = x;
        const parts: string[] = [];
        run.glyphs.forEach((glyph, i) => {
          const pos = run.positions[i];
          parts.push(
            glyph.path
              .scale(scale, -scale)
              .translate(pen + pos.xOffset * scale, baseline - pos.yOffset * scale)
              .toSVG(),
          );
          pen += pos.xAdvance * scale;
        });
        return parts.join("");
      },
    },
  };
}
