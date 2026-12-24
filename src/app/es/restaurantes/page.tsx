import { sitePage } from "@/components/site/site-page";

// Pagina del sito: restaurants, lingua es (fase 4, src/lib/site/routes.ts).
const page = sitePage("es", "restaurants");
export const generateMetadata = page.generateMetadata;
export default page.default;
