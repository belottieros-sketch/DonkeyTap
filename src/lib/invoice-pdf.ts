import fontkit from "@pdf-lib/fontkit";
import { PDFDocument, rgb, type PDFFont, type PDFPage } from "pdf-lib";

import { money, type Invoice, type Party } from "./billing";
import type { CardFonts } from "./qr-fonts";

/*
 * PDF della fattura (docs/PIANO-PANORAMICA.md), A4 verticale, con i dati copiati
 * nella fattura al momento dell'emissione (non quelli di oggi). Font Inter
 * incorporato: latino e cirillico, uguale su ogni computer.
 */

export type InvoiceLabels = {
  title: string;
  credit: string;
  number: string;
  date: string;
  from: string;
  to: string;
  taxId: string;
  description: string;
  quantity: string;
  unit: string;
  amount: string;
  subtotal: string;
  tax: string;
  total: string;
  corrects: string | null;
  paid: string | null;
};

const A4 = { w: 595.28, h: 841.89 };
const M = 50;
const INK = rgb(0.08, 0.09, 0.1);
const MUTED = rgb(0.42, 0.45, 0.48);
const ACCENT = rgb(0, 0.44, 0.42);
const LINE = rgb(0.85, 0.87, 0.88);

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const out: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let line = "";
    for (const word of paragraph.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= width || !line) line = next;
      else {
        out.push(line);
        line = word;
      }
    }
    out.push(line);
  }
  return out;
}

function partyLines(p: Party, taxLabel: string): string[] {
  return [
    p.name,
    p.tax_id ? `${taxLabel}: ${p.tax_id}` : "",
    p.address,
    [p.postal_code, p.city].filter(Boolean).join(" "),
    p.country,
    p.email,
  ].filter((l) => l && l.trim());
}

export async function invoicePdf(inv: Invoice, labels: InvoiceLabels, fonts: CardFonts, locale: string): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);
  doc.setTitle(`${inv.kind === "credit" ? labels.credit : labels.title} ${inv.code}`);
  doc.setCreator("DonkeyTap");
  doc.setProducer("DonkeyTap");
  const regular = await doc.embedFont(fonts.bytes.medium, { subset: true });
  const bold = await doc.embedFont(fonts.bytes.bold, { subset: true });
  const fmt = (cents: number) => money(cents, inv.currency, locale);
  const date = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString(locale, { timeZone: "UTC" });

  let page: PDFPage = doc.addPage([A4.w, A4.h]);
  let y = A4.h - M;
  const text = (s: string, x: number, size = 10, font = regular, color = INK) => page.drawText(s, { x, y, size, font, color });
  const right = (s: string, xRight: number, size = 10, font = regular, color = INK) =>
    page.drawText(s, { x: xRight - font.widthOfTextAtSize(s, size), y, size, font, color });
  const newPageIfNeeded = (need: number) => {
    if (y - need < M + 40) {
      page = doc.addPage([A4.w, A4.h]);
      y = A4.h - M;
    }
  };

  // Intestazione: titolo, numero e data.
  text(inv.kind === "credit" ? labels.credit : labels.title, M, 22, bold, ACCENT);
  right(`${labels.number}: ${inv.code}`, A4.w - M, 11, bold);
  y -= 16;
  right(`${labels.date}: ${date(inv.issued_on)}`, A4.w - M, 10, regular, MUTED);
  if (labels.corrects) {
    y -= 14;
    right(labels.corrects, A4.w - M, 9, regular, MUTED);
  }
  y -= 34;

  // Emittente e cliente affiancati.
  const colW = (A4.w - 2 * M - 30) / 2;
  const top = y;
  text(labels.from, M, 9, bold, MUTED);
  page.drawText(labels.to, { x: M + colW + 30, y, size: 9, font: bold, color: MUTED });
  y -= 15;
  const left = partyLines(inv.issuer, labels.taxId).flatMap((l) => wrap(l, regular, 10, colW));
  const rightLines = partyLines(inv.customer, labels.taxId).flatMap((l) => wrap(l, regular, 10, colW));
  for (let i = 0; i < Math.max(left.length, rightLines.length); i++) {
    if (left[i]) text(left[i], M, 10, i === 0 ? bold : regular);
    if (rightLines[i]) page.drawText(rightLines[i], { x: M + colW + 30, y, size: 10, font: i === 0 ? bold : regular, color: INK });
    y -= 14;
  }
  y = Math.min(y, top - 90) - 20;

  // Righe.
  const xQty = A4.w - M - 210;
  const xUnit = A4.w - M - 100;
  const xAmount = A4.w - M;
  const descW = xQty - M - 50;
  text(labels.description, M, 9, bold, MUTED);
  right(labels.quantity, xQty, 9, bold, MUTED);
  right(labels.unit, xUnit, 9, bold, MUTED);
  right(labels.amount, xAmount, 9, bold, MUTED);
  y -= 8;
  page.drawLine({ start: { x: M, y }, end: { x: A4.w - M, y }, thickness: 0.8, color: LINE });
  y -= 16;
  for (const line of inv.lines) {
    const desc = wrap(line.description, regular, 10, descW);
    newPageIfNeeded(desc.length * 13 + 10);
    const qty = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(line.quantity);
    right(qty, xQty);
    right(fmt(line.unit_cents), xUnit);
    right(fmt(Math.round(line.quantity * line.unit_cents)), xAmount);
    for (const d of desc) {
      text(d, M);
      y -= 13;
    }
    y -= 5;
  }
  page.drawLine({ start: { x: M, y: y + 6 }, end: { x: A4.w - M, y: y + 6 }, thickness: 0.8, color: LINE });
  y -= 14;

  // Totali.
  newPageIfNeeded(70);
  const xLabel = A4.w - M - 210;
  text(labels.subtotal, xLabel, 10, regular, MUTED);
  right(fmt(inv.subtotal_cents), xAmount);
  y -= 16;
  text(labels.tax, xLabel, 10, regular, MUTED);
  right(fmt(inv.tax_cents), xAmount);
  y -= 22;
  text(labels.total, xLabel, 13, bold);
  right(fmt(inv.total_cents), xAmount, 13, bold, ACCENT);
  y -= 22;
  if (labels.paid) {
    right(labels.paid, xAmount, 9, regular, MUTED);
    y -= 18;
  }

  // Nota della fattura e piè di pagina dell'emittente.
  const notes = [inv.note, inv.issuer.footer ?? ""].filter((n) => n && n.trim());
  for (const note of notes) {
    y -= 10;
    for (const l of wrap(note, regular, 9, A4.w - 2 * M)) {
      newPageIfNeeded(14);
      text(l, M, 9, regular, MUTED);
      y -= 12;
    }
  }

  return doc.save();
}
