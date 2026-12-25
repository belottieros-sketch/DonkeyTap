import type { Messages } from "@/lib/i18n/translator";
import type { SitePage } from "@/lib/site/routes";

export type PageText = { metaTitle: string; metaDescription: string; title: string; titleEnd?: string };

/** Titoli di ogni pagina del sito in una lingua: per i metadati e per l'immagine dei link condivisi. */
export function pageText(messages: Messages, page: SitePage): PageText {
  const site = messages.site;
  switch (page) {
    case "home":
      return { metaTitle: site.metaTitle, metaDescription: site.metaDescription, title: site.hero.title, titleEnd: site.hero.titleEnd };
    case "prices":
      return pick(site.pricesPage);
    case "restaurants":
      return pick(site.restaurantsPage);
    case "rentals":
      return pick(site.rentalsPage);
    case "qr":
      return pick(site.qrPage);
    case "faq":
      return pick(site.faqPage);
    case "contact":
      return pick(site.contactPage);
    case "towns":
      return pick(site.townsPage);
    case "businesses":
      return pick(site.businessesPage);
    case "people":
      return pick(site.peoplePage);
    case "hotels":
      return pick(site.hotelsPage);
    case "custom":
      return pick(site.customPage);
    case "legal":
      return { ...site.legalPage, title: site.footer.notice };
    case "licence":
      return {
        metaTitle: site.licence.metaTitle,
        metaDescription: site.licence.metaDescription,
        title: site.licence.pageTitle,
        titleEnd: site.licence.pageTitleEnd,
      };
  }
}

function pick(text: { metaTitle: string; metaDescription: string; title: string; titleEnd?: string }): PageText {
  return { metaTitle: text.metaTitle, metaDescription: text.metaDescription, title: text.title, titleEnd: text.titleEnd };
}
