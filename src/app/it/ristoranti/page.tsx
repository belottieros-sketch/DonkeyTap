import { sitePage } from "@/components/site/site-page";

// Pagina del sito: restaurants, lingua it (fase 4, src/lib/site/routes.ts).
const page = sitePage("it", "restaurants");
export const generateMetadata = page.generateMetadata;
export default page.default;
