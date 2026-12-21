import QRCode from "qrcode";

/*
 * File da scaricare per un QR (T3): QR da solo e cartoncini pronti
 * (A6 da tavolo, adesivo quadrato). Le misure sono in millimetri, così lo
 * stesso disegno serve all'SVG per la tipografia e al PDF.
 * Finché QR_BASE_URL non è il dominio definitivo, ogni file porta la
 * scritta "PROVA – non stampare".
 */

export type CardFormat = "a6" | "sticker";

export const CARD_SIZE: Record<CardFormat, { w: number; h: number }> = {
  a6: { w: 105, h: 148 },
  sticker: { w: 80, h: 80 },
};

export type CardText = {
  /** Nome del profilo, nella sua lingua predefinita. */
  name: string;
  /** "Inquadrami" nella lingua del profilo. */
  cta: string;
  /** Indirizzo breve sotto il QR, es. donkeytap.com/q/ab3k9mzq. */
  address: string;
  /** Scritta di prova, se l'indirizzo non è definitivo. */
  proof: string | null;
};

const INK = "#111111";
const PROOF = "#c81e1e";
const FONT = "Inter, Arial, Helvetica, sans-serif";

/** Moduli del QR (true = quadratino scuro), correzione d'errore M. */
export function qrMatrix(url: string): boolean[][] {
  const { modules } = QRCode.create(url, { errorCorrectionLevel: "M" });
  const rows: boolean[][] = [];
  for (let y = 0; y < modules.size; y++) {
    const row: boolean[] = [];
    for (let x = 0; x < modules.size; x++) row.push(Boolean(modules.get(y, x)));
    rows.push(row);
  }
  return rows;
}

/**
 * Tracciato SVG del QR in un quadrato di lato `size` che parte da (x, y).
 * Un solo path, quadratini uniti per riga: file leggero e nitido in stampa.
 */
export function qrPath(matrix: boolean[][], x: number, y: number, size: number): string {
  const cell = size / matrix.length;
  const parts: string[] = [];
  matrix.forEach((row, r) => {
    let c = 0;
    while (c < row.length) {
      if (!row[c]) {
        c++;
        continue;
      }
      const start = c;
      while (c < row.length && row[c]) c++;
      parts.push(`M${n(x + start * cell)} ${n(y + r * cell)}h${n((c - start) * cell)}v${n(cell)}h${n(-(c - start) * cell)}z`);
    }
  });
  return parts.join("");
}

/** QR da solo, con margine di 4 moduli (zona di rispetto). */
export function qrSvg(url: string, proof: string | null): string {
  const matrix = qrMatrix(url);
  const quiet = 4;
  const side = matrix.length + quiet * 2;
  const extra = proof ? 6 : 0;
  const body = [
    `<rect width="${side}" height="${side + extra}" fill="#fff"/>`,
    `<path fill="${proof ? PROOF : INK}" d="${qrPath(matrix, quiet, quiet, matrix.length)}"/>`,
    proof
      ? `<text x="${side / 2}" y="${side + 2}" font-family="${FONT}" font-size="3" font-weight="700" fill="${PROOF}" text-anchor="middle">${esc(proof)}</text>`
      : "",
  ].join("");
  return svg(`0 0 ${side} ${side + extra}`, `${side * 4}`, `${(side + extra) * 4}`, body);
}

/** Cartoncino pronto per la tipografia: nome, invito a inquadrare, QR, indirizzo. */
export function cardSvg(format: CardFormat, url: string, text: CardText): string {
  const { w, h } = CARD_SIZE[format];
  const layout = cardLayout(format, text);
  const matrix = qrMatrix(url);
  const parts: string[] = [`<rect width="${w}" height="${h}" fill="#fff"/>`];

  for (const line of layout.lines) {
    parts.push(
      `<text x="${n(w / 2)}" y="${n(line.y)}" font-family="${FONT}" font-size="${line.size}" font-weight="${line.weight}" fill="${line.color ?? INK}" text-anchor="middle">${esc(line.text)}</text>`,
    );
  }
  parts.push(`<path fill="${INK}" d="${qrPath(matrix, layout.qr.x, layout.qr.y, layout.qr.size)}"/>`);

  if (text.proof) {
    parts.push(
      `<g transform="rotate(-35 ${n(w / 2)} ${n(h / 2)})" opacity="0.85"><text x="${n(w / 2)}" y="${n(h / 2)}" font-family="${FONT}" font-size="${format === "a6" ? 7 : 5}" font-weight="800" fill="${PROOF}" text-anchor="middle">${esc(text.proof)}</text></g>`,
      `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" fill="none" stroke="${PROOF}" stroke-width="1" stroke-dasharray="3 2"/>`,
    );
  }
  return svg(`0 0 ${w} ${h}`, `${w}mm`, `${h}mm`, parts.join(""));
}

export type CardLine = { text: string; y: number; size: number; weight: number; color?: string };
export type CardLayout = { lines: CardLine[]; qr: { x: number; y: number; size: number } };

/**
 * Posizioni del cartoncino (mm, linea di base dei testi). Condiviso da SVG
 * e PDF perché i due file risultino uguali.
 */
export function cardLayout(format: CardFormat, text: CardText): CardLayout {
  const { w, h } = CARD_SIZE[format];
  if (format === "sticker") {
    const size = 54;
    return {
      qr: { x: (w - size) / 2, y: 13, size },
      lines: [
        { text: fit(text.cta, 26), y: 10, size: 5.5, weight: 800 },
        { text: fit(text.address, 40), y: 74, size: 3.2, weight: 500 },
      ],
    };
  }
  const size = 70;
  const names = wrap(text.name, 22, 2);
  const lines: CardLine[] = names.map((line, i) => ({ text: line, y: 20 + i * 8, size: 7, weight: 800 }));
  const ctaY = 20 + names.length * 8 + 6;
  lines.push({ text: fit(text.cta, 26), y: ctaY, size: 5.5, weight: 700 });
  const qrY = ctaY + 5;
  lines.push({ text: fit(text.address, 40), y: qrY + size + 8, size: 3.6, weight: 500 });
  lines.push({ text: "DONKEY LAB · Digital Tap", y: h - 8, size: 2.8, weight: 600, color: "#666666" });
  return { qr: { x: (w - size) / 2, y: qrY, size }, lines };
}

/** Va a capo sulle parole, al massimo `max` righe; l'ultima si accorcia con "…". */
export function wrap(value: string, width: number, max: number): string[] {
  const words = value.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= width || !current) {
      current = next;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  if (lines.length > max) {
    const kept = lines.slice(0, max);
    kept[max - 1] = fit(`${kept[max - 1]} ${lines[max]}`, width - 1).replace(/…?$/, "…");
    return kept.map((line) => fit(line, width));
  }
  return lines.map((line) => fit(line, width));
}

function fit(value: string, width: number): string {
  const chars = Array.from(value);
  return chars.length <= width ? value : `${chars.slice(0, width - 1).join("").trimEnd()}…`;
}

function svg(viewBox: string, width: string, height: string, body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${width}" height="${height}">${body}</svg>\n`;
}

function esc(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** Numeri corti nei tracciati (3 decimali). */
function n(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}
