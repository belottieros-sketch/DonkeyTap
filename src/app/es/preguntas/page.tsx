import { sitePage } from "@/components/site/site-page";

// Pagina del sito: faq, lingua es (fase 4, src/lib/site/routes.ts).
const page = sitePage("es", "faq");
export const generateMetadata = page.generateMetadata;
export default page.default;
