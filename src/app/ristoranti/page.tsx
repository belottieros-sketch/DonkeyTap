import type { Metadata } from "next";

import { SectorPage } from "@/components/site/sector-page";
import { siteMetadata } from "@/components/site/shell";
import { getTranslator } from "@/lib/i18n/translator";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslator("it");
  return siteMetadata(
    t("site.restaurantsPage.metaTitle"),
    t("site.restaurantsPage.metaDescription"),
  );
}

export default function RestaurantsPage() {
  return <SectorPage sector="restaurant" />;
}
