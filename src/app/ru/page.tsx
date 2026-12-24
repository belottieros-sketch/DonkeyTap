import { sitePage } from "@/components/site/site-page";

// Pagina del sito: home, lingua ru (fase 4, src/lib/site/routes.ts).
const page = sitePage("ru", "home");
export const generateMetadata = page.generateMetadata;
export default page.default;
