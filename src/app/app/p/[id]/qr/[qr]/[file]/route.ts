import sharp from "sharp";

import { editorLocale, textIn } from "@/lib/editor/context";
import { serverEnv } from "@/lib/env";
import { isLocale } from "@/lib/i18n/config";
import { getTranslator } from "@/lib/i18n/translator";
import { isFinalQrBase, qrUrl, shortQrAddress } from "@/lib/qr";
import { cardSvg, qrSvg, type CardFormat, type CardLogo } from "@/lib/qr-card";
import { loadCardFonts } from "@/lib/qr-fonts";
import { cardPdf } from "@/lib/qr-pdf";
import { createSessionClient } from "@/lib/supabase/server-client";

/*
 * Download dei file di un QR (T3), solo per chi può modificare il profilo
 * (client con la sessione: decide la RLS). File: qr.png, qr.svg, a6.svg e
 * a6.pdf (cartoncino da tavolo), sticker.svg e sticker.pdf (adesivo 8×8 cm).
 * Il QR Wi-Fi (C2) ha un cartoncino suo: simbolo del Wi-Fi e invito a collegarsi.
 */

const FILES = ["qr.png", "qr.svg", "a6.svg", "a6.pdf", "sticker.svg", "sticker.pdf"] as const;
type FileName = (typeof FILES)[number];
const UUID = /^[0-9a-f-]{36}$/;

export async function GET(_request: Request, ctx: RouteContext<"/app/p/[id]/qr/[qr]/[file]">) {
  const { id, qr, file } = await ctx.params;
  if (!UUID.test(id) || !UUID.test(qr) || !(FILES as readonly string[]).includes(file)) return missing();
  const kind = file as FileName;

  const supabase = await createSessionClient();
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) return missing();
  const [{ data: code }, { data: profile }] = await Promise.all([
    supabase.from("qr_codes").select("code, is_wifi").eq("id", qr).eq("profile_id", id).maybeSingle(),
    supabase.from("profiles").select("slug, name, default_language, logo_path").eq("id", id).maybeSingle(),
  ]);
  if (!code || !profile) return missing();
  // «Per iniziare» (T6.1): il primo download spunta la voce «QR scaricato».
  await supabase.rpc("mark_qr_downloaded", { p_qr: qr });

  const base = serverEnv().QR_BASE_URL;
  const url = qrUrl(base, code.code);
  const final = isFinalQrBase(base);
  const lang = isLocale(profile.default_language) ? profile.default_language : "es";
  const [t, editor, fonts] = await Promise.all([getTranslator(lang), editorLocale().then(getTranslator), loadCardFonts()]);
  const proof = final ? null : editor("editor.qr.proofMark");
  const [stem, ext] = kind.split(".");
  const wifi = code.is_wifi === true;
  const filename = `${final ? "" : "PROVA-"}donkeytap-${profile.slug}-${wifi ? "wifi-" : ""}${code.code}-${stem}.${ext}`;

  if (kind === "qr.svg") return send(qrSvg(url, proof, fonts.render), "image/svg+xml", filename);
  if (kind === "qr.png") {
    // Lo stesso SVG (testi in tracciati) convertito in PNG da 1200 px.
    const png = await sharp(Buffer.from(qrSvg(url, proof, fonts.render)), { density: 600 })
      .resize({ width: 1200 })
      .flatten({ background: "#ffffff" })
      .png()
      .toBuffer();
    return send(new Uint8Array(png), "image/png", filename);
  }

  const format: CardFormat = stem === "a6" ? "a6" : "sticker";
  const text = {
    name: textIn(profile.name as Record<string, string>, lang),
    // C2: il cartoncino del QR Wi-Fi ha il simbolo del Wi-Fi e "Inquadra per il Wi-Fi".
    cta: t(wifi ? "screen.scanWifi" : "screen.scanMe"),
    address: shortQrAddress(base, code.code),
    proof,
    ...(wifi ? { icon: "wifi" as const } : {}),
  };
  const logo = format === "a6" && !wifi ? await loadLogo(supabase, profile.logo_path) : null;
  if (ext === "svg") return send(cardSvg(format, url, text, fonts.render, logo), "image/svg+xml", filename);
  return send(new Uint8Array(await cardPdf(format, url, text, fonts, logo)), "application/pdf", filename);
}

/** Logo del profilo in PNG da 600 px (stampa nitida a 18 mm); senza logo, nulla. */
async function loadLogo(supabase: Awaited<ReturnType<typeof createSessionClient>>, path: string | null): Promise<CardLogo | null> {
  if (!path) return null;
  const { data } = await supabase.storage.from("logos").download(path);
  if (!data) return null;
  try {
    const png = await sharp(Buffer.from(await data.arrayBuffer()))
      .resize({ width: 600, height: 600, fit: "contain", background: { r: 255, g: 255, b: 255, alpha: 0 } })
      .png()
      .toBuffer();
    return { png: new Uint8Array(png) };
  } catch {
    return null;
  }
}

function send(body: string | Uint8Array<ArrayBuffer>, type: string, filename: string) {
  return new Response(body, {
    headers: {
      "Content-Type": type,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex",
    },
  });
}

function missing() {
  return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
}
