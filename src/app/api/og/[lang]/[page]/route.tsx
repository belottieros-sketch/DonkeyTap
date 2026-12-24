import { readFile } from "node:fs/promises";
import { join } from "node:path";

import { ImageResponse } from "next/og";

import { isLocale } from "@/lib/i18n/config";
import { loadMessages } from "@/lib/i18n/translator";
import { pageText } from "@/lib/site/page-text";
import { SITE_LANGS, SITE_PAGES, type SiteLang, type SitePage } from "@/lib/site/routes";

/**
 * Immagine dei link condivisi (WhatsApp, Facebook, Google), una per pagina e
 * lingua (fase 4, docs/PIANO-SITO.md): logo, titolo della pagina e aloni verdi
 * nello stile del sito. Generate in anticipo alla pubblicazione; la fase
 * «Estetica» potrà sostituirle con immagini vere.
 */
export function generateStaticParams() {
  return SITE_LANGS.flatMap((lang) => SITE_PAGES.map((page) => ({ lang, page })));
}

const font = readFile(join(process.cwd(), "assets/fonts/Inter-Bold.ttf"));
const logo = readFile(join(process.cwd(), "public/brand/donkeytap.svg")).then(
  (svg) => `data:image/svg+xml;base64,${svg.toString("base64")}`,
);

export async function GET(_request: Request, { params }: RouteContext<"/api/og/[lang]/[page]">) {
  const { lang, page } = await params;
  if (!isLocale(lang) || !(SITE_LANGS as readonly string[]).includes(lang) || !(SITE_PAGES as readonly string[]).includes(page)) {
    return new Response("Not found", { status: 404 });
  }
  const text = pageText(await loadMessages(lang as SiteLang), page as SitePage);
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          backgroundColor: "#ffffff",
          backgroundImage:
            "radial-gradient(circle at 100% 0%, rgba(31,161,152,0.45), rgba(255,255,255,0) 55%), radial-gradient(circle at 0% 100%, rgba(31,161,152,0.3), rgba(255,255,255,0) 50%)",
          fontFamily: "Inter",
        }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={await logo} width={311} height={100} alt="" />
        <div style={{ display: "flex", flexDirection: "column", fontSize: 72, lineHeight: 1.08, letterSpacing: -1.5 }}>
          <span style={{ color: "#1a1a1a" }}>{text.title}</span>
          {text.titleEnd ? <span style={{ color: "#00857f" }}>{text.titleEnd}</span> : null}
        </div>
        <div style={{ display: "flex", fontSize: 30, color: "#555b5b" }}>donkeytap.com</div>
      </div>
    ),
    {
      width: 1200,
      height: 630,
      fonts: [{ name: "Inter", data: await font, weight: 700, style: "normal" }],
    },
  );
}
