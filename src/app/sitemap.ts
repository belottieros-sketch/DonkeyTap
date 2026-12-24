import type { MetadataRoute } from "next";

import { publicEnv } from "@/lib/env";
import { BASE_LANG, SITE_LANGS, SITE_PAGES, siteAlternates } from "@/lib/site/routes";

/**
 * Pagine del sito per i motori di ricerca, in 5 lingue con le alternative
 * (fase 4). Le note legali (segnaposto, noindex) restano fuori, come per ora
 * le pagine dei clienti: si indicizzeranno solo quelle pubbliche e complete.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = publicEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, "");
  const abs = (path: string) => `${base}${path === "/" ? "" : path}` || base;
  return SITE_PAGES.filter((page) => page !== "legal").flatMap((page) => {
    const links = siteAlternates(page);
    const languages = Object.fromEntries([
      ...SITE_LANGS.map((lang) => [lang, abs(links[lang])]),
      ["x-default", abs(links[BASE_LANG])],
    ]);
    return SITE_LANGS.map((lang) => ({
      url: abs(links[lang]),
      changeFrequency: "monthly" as const,
      priority: page === "home" ? 1 : 0.7,
      alternates: { languages },
    }));
  });
}
