// Icone della web app (T5.5, W1/W2): la testa dell'asino del logo DonkeyTap
// su fondo bianco, nelle misure del manifest e della schermata Home.
// Uso: npm run app:icons (rigenera public/icons/).
import { readFile } from "node:fs/promises";

import sharp from "sharp";

const svg = await readFile(new URL("../public/brand/donkeytap.svg", import.meta.url), "utf8");
// Solo la testa: i primi 450 punti del disegno (larghezza totale 3102).
const head = Buffer.from(svg.replace(/viewBox="[^"]*"/, 'viewBox="0 0 450 997"'));

async function icon(size, scale, file) {
  const inner = Math.round(size * scale);
  const drawing = await sharp(head, { density: 600 }).resize({ height: inner, width: inner, fit: "contain", background: "#ffffff00" }).png().toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: "#ffffff" } })
    .composite([{ input: drawing, gravity: "center" }])
    .png()
    .toFile(new URL(`../public/icons/${file}`, import.meta.url).pathname);
}

await icon(192, 0.8, "icon-192.png");
await icon(512, 0.8, "icon-512.png");
// Maskable: il sistema può ritagliare un cerchio, il disegno resta nel 60% centrale.
await icon(512, 0.6, "maskable-512.png");
await icon(180, 0.78, "apple-touch-icon.png");
console.log("Icone scritte in public/icons/");
