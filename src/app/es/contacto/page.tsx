import { sitePage } from "@/components/site/site-page";

// Pagina del sito: contact, lingua es (fase 4, src/lib/site/routes.ts).
const page = sitePage("es", "contact");
export const generateMetadata = page.generateMetadata;
export default page.default;
