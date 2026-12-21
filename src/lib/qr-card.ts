import QRCode from "qrcode";

/*
 * File da scaricare per un QR (T3): QR da solo e cartoncini pronti
 * (A6 da tavolo, adesivo quadrato). Le misure sono in millimetri e la
 * disposizione (cardLayout) è la stessa per l'SVG della tipografia e per
 * il PDF. I testi negli SVG sono tracciati (nessun font da installare).
 * Finché QR_BASE_URL non è il dominio definitivo, ogni file porta la
 * scritta "PROVA – non stampare".
 */

export type CardFormat = "a6" | "sticker";
export type Weight = "medium" | "bold";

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
  /** QR Wi-Fi della casa (C2): simbolo del Wi-Fi al posto del logo. */
  icon?: "wifi";
};

/** Misura e disegna i testi (src/lib/qr-fonts.ts, font Inter). */
export type TextRenderer = {
  /** Larghezza in mm di `text` alla dimensione `size` (mm). */
  measure(text: string, size: number, weight: Weight): number;
  /** Tracciato SVG del testo che parte da x, sulla linea di base. */
  outline(text: string, size: number, weight: Weight, x: number, baseline: number): string;
};

/** Logo già pronto (PNG quadrato) per SVG e PDF. */
export type CardLogo = { png: Uint8Array };

export const INK = "#111111";
export const MUTED = "#666666";
export const PROOF = "#c81e1e";
export const PROOF_ANGLE = 35;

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

/** QR da solo, con margine di 4 moduli (zona di rispetto); misure in moduli. */
export function qrSvg(url: string, proof: string | null, render: TextRenderer): string {
  const matrix = qrMatrix(url);
  const quiet = 4;
  const side = matrix.length + quiet * 2;
  const extra = proof ? 6 : 0;
  const parts = [
    `<rect width="${side}" height="${side + extra}" fill="#fff"/>`,
    `<path fill="${proof ? PROOF : INK}" d="${qrPath(matrix, quiet, quiet, matrix.length)}"/>`,
  ];
  if (proof) parts.push(centered(render, { text: proof, y: side + 2, size: 3, weight: "bold", color: PROOF }, side / 2));
  return svg(`0 0 ${side} ${side + extra}`, `${side * 4}`, `${(side + extra) * 4}`, parts.join(""));
}

/** Cartoncino pronto per la tipografia: logo, nome, invito a inquadrare, QR, indirizzo. */
export function cardSvg(format: CardFormat, url: string, text: CardText, render: TextRenderer, logo?: CardLogo | null): string {
  const { w, h } = CARD_SIZE[format];
  const layout = cardLayout(format, text, render, Boolean(logo));
  const parts: string[] = [`<rect width="${w}" height="${h}" fill="#fff"/>`];

  if (logo && layout.logo) {
    const { x, y, size } = layout.logo;
    const data = Buffer.from(logo.png).toString("base64");
    parts.push(`<image x="${n(x)}" y="${n(y)}" width="${size}" height="${size}" preserveAspectRatio="xMidYMid meet" href="data:image/png;base64,${data}"/>`);
  }
  if (layout.icon) parts.push(`<path fill="${INK}" d="${wifiPath(layout.icon.x, layout.icon.y, layout.icon.size)}"/>`);
  for (const line of layout.lines) parts.push(centered(render, line, w / 2));
  parts.push(`<path fill="${INK}" d="${qrPath(qrMatrix(url), layout.qr.x, layout.qr.y, layout.qr.size)}"/>`);

  if (layout.proof) {
    const { text: proofText, size } = layout.proof;
    const width = render.measure(proofText, size, "bold");
    parts.push(
      `<g transform="rotate(${-PROOF_ANGLE} ${n(w / 2)} ${n(h / 2)})" opacity="0.85"><path fill="${PROOF}" d="${render.outline(proofText, size, "bold", w / 2 - width / 2, h / 2 + size * 0.35)}"/></g>`,
      `<rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" fill="none" stroke="${PROOF}" stroke-width="1" stroke-dasharray="3 2"/>`,
    );
  }
  return svg(`0 0 ${w} ${h}`, `${w}mm`, `${h}mm`, parts.join(""));
}

export type CardLine = { text: string; y: number; size: number; weight: Weight; color?: string };
export type CardLayout = {
  lines: CardLine[];
  qr: { x: number; y: number; size: number };
  logo: { x: number; y: number; size: number } | null;
  /** Simbolo del Wi-Fi (cartoncino del QR Wi-Fi), nello stesso posto del logo. */
  icon: { x: number; y: number; size: number } | null;
  proof: { text: string; size: number } | null;
};

/**
 * Simbolo del Wi-Fi pieno (tre archi e un punto) nel quadrato x, y, size (mm):
 * un tracciato solo, uguale in SVG e PDF.
 */
export function wifiPath(x: number, y: number, size: number): string {
  const k = size / 24;
  const cx = 12;
  const cy = 20;
  const p = (px: number, py: number) => `${n(x + px * k)} ${n(y + py * k)}`;
  const s45 = Math.SQRT1_2;
  const ring = (inner: number, outer: number) =>
    `M${p(cx - outer * s45, cy - outer * s45)}A${n(outer * k)} ${n(outer * k)} 0 0 1 ${p(cx + outer * s45, cy - outer * s45)}` +
    `L${p(cx + inner * s45, cy - inner * s45)}A${n(inner * k)} ${n(inner * k)} 0 0 0 ${p(cx - inner * s45, cy - inner * s45)}Z`;
  const r = 1.9;
  const dot = `M${p(cx - r, cy)}A${n(r * k)} ${n(r * k)} 0 1 0 ${p(cx + r, cy)}A${n(r * k)} ${n(r * k)} 0 1 0 ${p(cx - r, cy)}Z`;
  return ring(4.2, 6.8) + ring(8.6, 11.2) + ring(13, 15.6) + dot;
}

/**
 * Posizioni del cartoncino (mm; y dei testi = linea di base). Condiviso da
 * SVG e PDF perché i due file risultino uguali. I testi lunghi vanno a capo
 * (nome, max 2 righe) o si rimpiccioliscono fino al 70% prima di accorciarsi.
 */
export function cardLayout(format: CardFormat, text: CardText, render: TextRenderer, hasLogo = false): CardLayout {
  const { w, h } = CARD_SIZE[format];
  const measure = render.measure;
  const proof = text.proof ? { text: text.proof, size: fitSize(measure, text.proof, format === "a6" ? 7 : 5, "bold", w * 0.95) } : null;

  if (format === "sticker") {
    const size = 54;
    const max = w - 12;
    return {
      qr: { x: (w - size) / 2, y: 13, size },
      logo: null,
      icon: null,
      proof,
      lines: [fitLine(measure, { text: text.cta, y: 10, size: 5.5, weight: "bold" }, max), fitLine(measure, { text: text.address, y: 74, size: 3.2, weight: "medium" }, max)],
    };
  }

  const max = w - 20;
  const slot = { x: (w - 18) / 2, y: 9, size: 18 };
  const icon = text.icon === "wifi" ? slot : null;
  const logo = hasLogo && !icon ? slot : null;
  const names = wrap(text.name, (line) => measure(line, 7, "bold"), max, 2);
  const first = logo || icon ? 36 : 20;
  const lines: CardLine[] = names.map((line, i) => ({ text: line, y: first + i * 8, size: 7, weight: "bold" }));
  const ctaY = first + Math.max(names.length - 1, 0) * 8 + (names.length ? 14 : 0);
  lines.push(fitLine(measure, { text: text.cta, y: ctaY, size: 5.5, weight: "bold" }, max));
  const qrSize = logo || icon ? 62 : 70;
  const qrY = ctaY + 5;
  lines.push(fitLine(measure, { text: text.address, y: qrY + qrSize + 8, size: 3.6, weight: "medium" }, max));
  lines.push({ text: "DONKEY LAB · Digital Tap", y: h - 8, size: 2.8, weight: "medium", color: MUTED });
  return { qr: { x: (w - qrSize) / 2, y: qrY, size: qrSize }, logo, icon, proof, lines };
}

/** Va a capo sulle parole entro `max` mm; al massimo `rows` righe, l'ultima si accorcia con "…". */
export function wrap(value: string, width: (line: string) => number, max: number, rows: number): string[] {
  const words = value.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (!current || width(next) <= max) current = next;
    else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  const kept = lines.slice(0, rows);
  if (lines.length > rows) kept[rows - 1] = `${kept[rows - 1]} ${lines.slice(rows).join(" ")}`;
  return kept.map((line, i) => (width(line) <= max && !(i === rows - 1 && lines.length > rows) ? line : ellipsis(line, width, max)));
}

function fitSize(measure: TextRenderer["measure"], text: string, size: number, weight: Weight, max: number): number {
  const width = measure(text, size, weight);
  return width <= max ? size : Math.max(size * 0.7, (size * max) / width);
}

function fitLine(measure: TextRenderer["measure"], line: CardLine, max: number): CardLine {
  const size = fitSize(measure, line.text, line.size, line.weight, max);
  const text = measure(line.text, size, line.weight) <= max ? line.text : ellipsis(line.text, (t) => measure(t, size, line.weight), max);
  return { ...line, size, text };
}

function ellipsis(value: string, width: (line: string) => number, max: number): string {
  const chars = Array.from(value);
  while (chars.length > 1 && width(`${chars.join("").trimEnd()}…`) > max) chars.pop();
  return `${chars.join("").trimEnd()}…`;
}

function centered(render: TextRenderer, line: CardLine, cx: number): string {
  const width = render.measure(line.text, line.size, line.weight);
  return `<path fill="${line.color ?? INK}" d="${render.outline(line.text, line.size, line.weight, cx - width / 2, line.y)}"/>`;
}

function svg(viewBox: string, width: string, height: string, body: string): string {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="${width}" height="${height}">${body}</svg>\n`;
}

/** Numeri corti nei tracciati (3 decimali). */
function n(value: number): string {
  return String(Math.round(value * 1000) / 1000);
}
