import { sitePage } from "@/components/site/site-page";

// Pagina del sito: restaurants, lingua en (fase 4, src/lib/site/routes.ts).
const page = sitePage("en", "restaurants");
export const generateMetadata = page.generateMetadata;
export default page.default;
