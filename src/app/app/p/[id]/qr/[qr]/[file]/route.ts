import QRCode from "qrcode";

import { editorLocale, textIn } from "@/lib/editor/context";
import { serverEnv } from "@/lib/env";
import { isLocale } from "@/lib/i18n/config";
import { getTranslator } from "@/lib/i18n/translator";
import { isFinalQrBase, qrUrl, shortQrAddress } from "@/lib/qr";
import { cardSvg, qrSvg } from "@/lib/qr-card";
import { createSessionClient } from "@/lib/supabase/server-client";

/*
 * Download dei file di un QR (T3), solo per chi può modificare il profilo
 * (client con la sessione: decide la RLS). File: qr.png, qr.svg,
 * a6.svg (cartoncino da tavolo), sticker.svg (adesivo quadrato).
 */

const FILES = ["qr.png", "qr.svg", "a6.svg", "sticker.svg"] as const;
type FileName = (typeof FILES)[number];
const UUID = /^[0-9a-f-]{36}$/;

export async function GET(_request: Request, ctx: RouteContext<"/app/p/[id]/qr/[qr]/[file]">) {
  const { id, qr, file } = await ctx.params;
  if (!UUID.test(id) || !UUID.test(qr) || !(FILES as readonly string[]).includes(file)) return missing();

  const supabase = await createSessionClient();
  const { data: user } = await supabase.auth.getUser();
  if (!user.user) return missing();
  const [{ data: code }, { data: profile }] = await Promise.all([
    supabase.from("qr_codes").select("code").eq("id", qr).eq("profile_id", id).maybeSingle(),
    supabase.from("profiles").select("slug, name, default_language").eq("id", id).maybeSingle(),
  ]);
  if (!code || !profile) return missing();

  const base = serverEnv().QR_BASE_URL;
  const url = qrUrl(base, code.code);
  const final = isFinalQrBase(base);
  const lang = isLocale(profile.default_language) ? profile.default_language : "es";
  const [t, editor] = await Promise.all([getTranslator(lang), editorLocale().then(getTranslator)]);
  const proof = final ? null : editor("editor.qr.proofMark");
  const name = `${final ? "" : "PROVA-"}donkeytap-${profile.slug}-${code.code}-${(file as FileName).replace(".", "-")}`.slice(0, 120);

  const kind = file as FileName;
  if (kind === "qr.png") {
    const png = await QRCode.toBuffer(url, {
      type: "png",
      width: 1200,
      margin: 4,
      errorCorrectionLevel: "M",
      // Di prova: QR rosso e nome del file con PROVA (la scritta arriva con il PDF).
      color: { dark: final ? "#111111" : "#c81e1e", light: "#ffffff" },
    });
    return send(new Uint8Array(png), "image/png", `${name.replace(/-png$/, "")}.png`);
  }
  if (kind === "qr.svg") return send(qrSvg(url, proof), "image/svg+xml", `${name.replace(/-svg$/, "")}.svg`);

  const svg = cardSvg(kind === "a6.svg" ? "a6" : "sticker", url, {
    name: textIn(profile.name as Record<string, string>, lang),
    cta: t("screen.scanMe"),
    address: shortQrAddress(base, code.code),
    proof,
  });
  return send(svg, "image/svg+xml", `${name.replace(/-svg$/, "")}.svg`);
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
