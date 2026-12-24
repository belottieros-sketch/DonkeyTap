import { sitePage } from "@/components/site/site-page";

// Pagina del sito: rentals, lingua de (fase 4, src/lib/site/routes.ts).
const page = sitePage("de", "rentals");
export const generateMetadata = page.generateMetadata;
export default page.default;
