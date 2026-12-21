// Genera i loghi dei servizi in public/brand/ (T1.5, docs/PIANO-GRAFICA.md).
//
// - Marchi in un colore: tracciato da Simple Icons (CC0), con il colore che
//   ha l'icona ufficiale dell'app del marchio.
// - Marchi a più colori o senza tracciato pubblico: file ufficiali da
//   assets/brand-originals/ (fonti in FONTI.md), copiati senza modifiche.
//
// I file generati sono nel repository: si rigenerano solo quando cambia
// l'elenco, con `npm run brand:icons`. Fondo, dimensione e comportamento di
// notte di ogni icona stanno nel database (tabella link_services).

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import sharp from "sharp";
import * as si from "simple-icons";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "public/brand");
const originals = path.join(root, "assets/brand-originals");

// Sotto ai simboli con parti "vuote" (la f di Facebook, l'aereo di Telegram…)
// un fondo bianco: di notte, sul vetro scuro, le parti vuote restano bianche.
const BACKING = {
  circle: '<circle cx="12" cy="12" r="11.6" fill="#fff"/>',
  triangle: '<path d="M9.3 8.2v7.6l6.6-3.8z" fill="#fff"/>',
};

/** [file, icona Simple Icons, colore del simbolo ("brand" = colore del marchio), fondo sotto il simbolo] */
const SIMPLE = [
  ["whatsapp", "siWhatsapp", "#ffffff"],
  ["facebook", "siFacebook", "brand", "circle"],
  ["tiktok", "siTiktok", "#ffffff"],
  ["tripadvisor", "siTripadvisor", "#000000"],
  ["ubereats", "siUbereats", "#000000"],
  ["glovo", "siGlovo", "#00a082"],
  ["justeat", "siJusteat", "#ffffff"],
  ["deliveroo", "siDeliveroo", "#ffffff"],
  ["youtube", "siYoutube", "brand", "triangle"],
  ["spotify", "siSpotify", "brand"],
  ["paypal", "siPaypal", "brand"],
  ["paypal-dark", "siPaypal", "#ffffff"],
  ["booking", "siBookingdotcom", "#ffffff"],
  ["airbnb", "siAirbnb", "brand"],
  ["telegram", "siTelegram", "brand", "circle"],
  ["threads", "siThreads", "#ffffff"],
  ["x", "siX", "#ffffff"],
  ["pinterest", "siPinterest", "brand", "circle"],
  ["yelp", "siYelp", "#ffffff"],
  // Contatto e messaggi
  ["messenger", "siMessenger", "#ffffff"],
  ["signal", "siSignal", "#ffffff"],
  ["viber", "siViber", "#ffffff"],
  ["line", "siLine", "#ffffff"],
  ["wechat", "siWechat", "#ffffff"],
  ["threema", "siThreema", "brand"],
  ["discord", "siDiscord", "#ffffff"],
  ["zoom", "siZoom", "#ffffff"],
  ["keybase", "siKeybase", "#ffffff"],
  // Social
  ["snapchat", "siSnapchat", "#000000"],
  ["twitch", "siTwitch", "#ffffff"],
  ["vk", "siVk", "#ffffff"],
  ["qzone", "siQzone", "brand"],
  ["reddit", "siReddit", "#ffffff"],
  ["quora", "siQuora", "#ffffff"],
  ["tumblr", "siTumblr", "#ffffff"],
  ["clubhouse", "siClubhouse", "#000000"],
  // Lavoro e portfolio
  ["github", "siGithub", "#ffffff"],
  ["behance", "siBehance", "#ffffff"],
  ["dribbble", "siDribbble", "#ffffff"],
  ["vsco", "siVsco", "#ffffff"],
  ["flickr", "siFlickr", "brand"],
  ["medium", "siMedium", "#000000"],
  ["blogger", "siBlogger", "#ffffff"],
  ["patreon", "siPatreon", "#ffffff"],
  ["upwork", "siUpwork", "#ffffff"],
  ["fiverr", "siFiverr", "#ffffff"],
  ["freelancer", "siFreelancer", "#ffffff"],
  ["xing", "siXing", "#ffffff"],
  ["kununu", "siKununu", "#000000"],
  ["calendly", "siCalendly", "#ffffff"],
  ["meetup", "siMeetup", "#ffffff"],
  // Finanza
  ["revolut", "siRevolut", "#ffffff"],
  ["monzo", "siMonzo", "#ffffff"],
  ["venmo", "siVenmo", "#ffffff"],
  ["cashapp", "siCashapp", "#ffffff"],
  // Musica e video
  ["soundcloud", "siSoundcloud", "#ffffff"],
  ["mixcloud", "siMixcloud", "#ffffff"],
  ["deezer", "siDeezer", "#ffffff"],
  ["tidal", "siTidal", "#ffffff"],
  ["vimeo", "siVimeo", "#ffffff"],
  // Altro
  ["zillow", "siZillow", "#ffffff"],
  ["what3words", "siWhat3words", "#ffffff"],
];

/** [file pubblicato, file originale] */
const COPY = [
  ["google.png", "google-g.png"],
  ["google-maps.png", "google-maps-192.png"],
  ["gmail.png", "gmail-192.png"],
  ["thefork.png", "thefork-crop.png"],
  ["linkedin.png", "linkedin-in-bug-white.png"],
  ["slack.svg", "slack-mark.svg"],
  ["onlyfans.png", "onlyfans-circle-400.png"],
];

fs.mkdirSync(out, { recursive: true });

for (const [file, key, ink, backing] of SIMPLE) {
  const icon = si[key];
  if (!icon) throw new Error(`Simple Icons non ha ${key}`);
  const fill = ink === "brand" ? `#${icon.hex.toLowerCase()}` : ink;
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">` +
    (backing ? BACKING[backing] : "") +
    `<path fill="${fill}" d="${icon.path}"/></svg>\n`;
  fs.writeFileSync(path.join(out, `${file}.svg`), svg);
}

for (const [file, source] of COPY) {
  fs.copyFileSync(path.join(originals, source), path.join(out, file));
}

// Eventbrite: segno ufficiale in nero, colorato con l'arancione del marchio e
// con un fondo bianco sotto la "e" (come Facebook).
const eventbrite = fs
  .readFileSync(path.join(originals, "eventbrite-mark.svg"), "utf8")
  .replace(/<\?xml[^>]*>|<!DOCTYPE[^>]*>|<metadata>[\s\S]*?<\/metadata>/g, "")
  .replace(/\s(width|height)="[^"]*"/g, "")
  .replace('fill="#000000"', 'fill="#f05537"')
  .replace("<g ", '<circle cx="500" cy="500" r="470" fill="#fff"/><g ')
  .trim();
fs.writeFileSync(path.join(out, "eventbrite.svg"), `${eventbrite}\n`);

// Marchio DonkeyTap (file di Eros): chiaro per sfondi chiari, negativo per
// sfondi scuri. Si tolgono intestazioni e attributi dell'editor grafico.
for (const [file, source] of [
  ["donkeytap.svg", "donkeytap-logo.svg"],
  ["donkeytap-negativo.svg", "donkeytap-logo-negativo.svg"],
]) {
  const svg = fs
    .readFileSync(path.join(originals, source), "utf8")
    .replace(/<\?xml[^>]*>|<!DOCTYPE[^>]*>/g, "")
    .replace(/\s(width|height|version|xml:space|xmlns:xlink|xmlns:affinity)="[^"]*"/g, "")
    .replace(/\sid="[^"]*"/g, "")
    .trim();
  fs.writeFileSync(path.join(out, file), `${svg}\n`);
}

// Instagram: glifo ufficiale a gradiente (kit di Meta). Si toglie il bordo
// trasparente e un 3% per lato, così gli angoli li arrotonda la piastrella.
{
  const source = path.join(originals, "instagram-glyph-gradient.png");
  const { data, info } = await sharp(source).trim().toBuffer({ resolveWithObject: true });
  const inset = Math.round(Math.min(info.width, info.height) * 0.03);
  const side = Math.min(info.width, info.height) - 2 * inset;
  await sharp(data)
    .extract({ left: inset, top: inset, width: side, height: side })
    .resize(180, 180)
    .webp({ quality: 88 })
    .toFile(path.join(out, "instagram.webp"));
}

console.log(`Loghi scritti in ${path.relative(root, out)}/`);
