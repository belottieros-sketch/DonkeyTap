import type { Metadata } from "next";

import { ContactPage } from "@/components/site/pages/contact";
import { FaqPage } from "@/components/site/pages/faq";
import { HomePage } from "@/components/site/pages/home";
import { LegalPage } from "@/components/site/pages/legal";
import { LicencePage } from "@/components/site/pages/licence";
import { CustomPage } from "@/components/site/pages/custom";
import { PricesPage } from "@/components/site/pages/prices";
import { QrPage } from "@/components/site/pages/qr";
import { SectorPage } from "@/components/site/sector-page";
import { siteMetadata } from "@/components/site/shell";
import { loadMessages } from "@/lib/i18n/translator";
import { pageText } from "@/lib/site/page-text";
import type { SiteLang, SitePage } from "@/lib/site/routes";

/**
 * Una pagina del sito in una lingua (fase 4): ogni file in src/app che la
 * pubblica (per esempio src/app/es/precios/page.tsx) è solo
 * `const page = sitePage("es", "prices")` più i due export (vedi i file).
 */
export function sitePage(lang: SiteLang, page: SitePage) {
  async function generateMetadata(): Promise<Metadata> {
    const text = pageText(await loadMessages(lang), page);
    return siteMetadata(lang, page, text.metaTitle, text.metaDescription);
  }
  function Page() {
    switch (page) {
      case "home":
        return <HomePage lang={lang} />;
      case "prices":
        return <PricesPage lang={lang} />;
      case "restaurants":
        return <SectorPage lang={lang} sector="restaurant" />;
      case "rentals":
        return <SectorPage lang={lang} sector="rental" />;
      case "towns":
        return <SectorPage lang={lang} sector="town" />;
      case "businesses":
        return <SectorPage lang={lang} sector="business" />;
      case "people":
        return <SectorPage lang={lang} sector="person" />;
      case "hotels":
        return <SectorPage lang={lang} sector="hotel" />;
      case "custom":
        return <CustomPage lang={lang} />;
      case "qr":
        return <QrPage lang={lang} />;
      case "faq":
        return <FaqPage lang={lang} />;
      case "contact":
        return <ContactPage lang={lang} />;
      case "legal":
        return <LegalPage lang={lang} />;
      case "licence":
        return <LicencePage lang={lang} />;
    }
  }
  return { default: Page, generateMetadata };
}
