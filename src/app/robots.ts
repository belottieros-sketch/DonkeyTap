import type { MetadataRoute } from "next";

import { publicEnv } from "@/lib/env";
import { isFinalQrBase } from "@/lib/qr";

/**
 * Regole per i motori di ricerca (fase 4). Sul sito di prova niente
 * indicizzazione; sul dominio definitivo restano fuori area riservata,
 * accesso, API e reindirizzamenti dei QR.
 */
export default function robots(): MetadataRoute.Robots {
  const base = publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  if (!isFinalQrBase(base)) return { rules: { userAgent: "*", disallow: "/" } };
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/api/og/"],
      disallow: ["/app", "/api/", "/q/", "/p/", "/accedi", "/entra", "/account", "/rubrica", "/riscatta", "/crea", "/offline", "/auth"],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
