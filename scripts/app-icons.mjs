// Icone della web app (T5.5, W1/W2): l'icona "Digital Tap" di Eros
// (assets/brand-originals/icona-digital-tap.svg, scelta il 2026-12-21) su fondo
// bianco, nelle misure del manifest e della schermata Home.
// Uso: npm run app:icons (rigenera public/icons/).
import sharp from "sharp";

const source = new URL("../assets/brand-originals/icona-digital-tap.svg", import.meta.url).pathname;

async function icon(size, scale, file) {
  const inner = Math.round(size * scale);
  const drawing = await sharp(source, { density: 72 })
    .resize({ height: inner, width: inner, fit: "contain", background: "#ffffff00" })
    .png()
    .toBuffer();
  await sharp({ create: { width: size, height: size, channels: 4, background: "#ffffff" } })
    .composite([{ input: drawing, gravity: "center" }])
    .png()
    .toFile(new URL(`../public/icons/${file}`, import.meta.url).pathname);
}

await icon(192, 0.86, "icon-192.png");
await icon(512, 0.86, "icon-512.png");
// Maskable: Android può ritagliare un cerchio, il disegno resta nel 62% centrale.
await icon(512, 0.62, "maskable-512.png");
await icon(180, 0.86, "apple-touch-icon.png");
console.log("Icone scritte in public/icons/");
