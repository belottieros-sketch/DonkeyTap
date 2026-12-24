import { sitePage } from "@/components/site/site-page";

// Pagina del sito: legal, lingua ru (fase 4, src/lib/site/routes.ts).
const page = sitePage("ru", "legal");
export const generateMetadata = page.generateMetadata;
export default page.default;
