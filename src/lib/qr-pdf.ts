import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, degrees, rgb, type PDFFont } from "pdf-lib";

import { CARD_SIZE, INK, PROOF, PROOF_ANGLE, cardLayout, qrMatrix, qrPath, wifiPath, type CardFormat, type CardLogo, type CardText } from "./qr-card";
import type { CardFonts } from "./qr-fonts";

/*
 * PDF del cartoncino (T3), alla misura reale (A6 o 8×8 cm), con la stessa
 * disposizione dell'SVG. Font Inter incorporato (solo i caratteri usati):
 * si stampa uguale su ogni computer, anche in russo.
 */

const PT = 72 / 25.4; // punti per millimetro

export async function cardPdf(format: CardFormat, url: string, text: CardText, fonts: CardFonts, logo?: CardLogo | null): Promise<Uint8Array> {
  const { w, h } = CARD_SIZE[format];
  const layout = cardLayout(format, text, fonts.render, Boolean(logo));
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(`${text.name} · ${text.address}`);
  doc.setCreator("DonkeyTap");
  doc.setProducer("DonkeyTap");
  const embedded: Record<"medium" | "bold", PDFFont> = {
    medium: await doc.embedFont(fonts.bytes.medium, { subset: true }),
    bold: await doc.embedFont(fonts.bytes.bold, { subset: true }),
  };
  const page = doc.addPage([w * PT, h * PT]);
  // y dall'alto (mm) → y dal basso (punti).
  const y = (mm: number) => (h - mm) * PT;

  if (logo && layout.logo) {
    const image = await doc.embedPng(logo.png);
    const { x, y: top, size } = layout.logo;
    page.drawImage(image, { x: x * PT, y: y(top + size), width: size * PT, height: size * PT });
  }

  if (layout.icon) {
    page.drawSvgPath(wifiPath(layout.icon.x, layout.icon.y, layout.icon.size), { x: 0, y: h * PT, scale: PT, color: color(INK), borderWidth: 0 });
  }

  for (const line of layout.lines) {
    const width = fonts.render.measure(line.text, line.size, line.weight);
    page.drawText(line.text, {
      x: (w / 2 - width / 2) * PT,
      y: y(line.y),
      size: line.size * PT,
      font: embedded[line.weight],
      color: color(line.color ?? INK),
    });
  }

  // drawSvgPath usa le coordinate SVG (y verso il basso) a partire da (x, y).
  page.drawSvgPath(qrPath(qrMatrix(url), layout.qr.x, layout.qr.y, layout.qr.size), {
    x: 0,
    y: h * PT,
    scale: PT,
    color: color(INK),
    borderWidth: 0,
  });

  if (layout.proof) {
    const { text: proof, size } = layout.proof;
    const width = fonts.render.measure(proof, size, "bold");
    const angle = (PROOF_ANGLE * Math.PI) / 180;
    // Centro del foglio, poi indietro di metà scritta lungo la diagonale.
    const cx = (w / 2) * PT;
    const cy = (h / 2) * PT;
    const back = (width / 2) * PT;
    const drop = size * 0.35 * PT;
    page.drawText(proof, {
      x: cx - back * Math.cos(angle) + drop * Math.sin(angle),
      y: cy - back * Math.sin(angle) - drop * Math.cos(angle),
      size: size * PT,
      font: embedded.bold,
      color: color(PROOF),
      opacity: 0.85,
      rotate: degrees(PROOF_ANGLE),
    });
    page.drawRectangle({
      x: 0.5 * PT,
      y: 0.5 * PT,
      width: (w - 1) * PT,
      height: (h - 1) * PT,
      borderColor: color(PROOF),
      borderWidth: PT,
      borderDashArray: [3 * PT, 2 * PT],
    });
  }
  return doc.save();
}

function color(hex: string) {
  const value = Number.parseInt(hex.slice(1), 16);
  return rgb(((value >> 16) & 255) / 255, ((value >> 8) & 255) / 255, (value & 255) / 255);
}
