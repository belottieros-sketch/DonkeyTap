import { sitePage } from "@/components/site/site-page";

// Pagina del sito: licence, lingua ru (licenze gratuite, src/lib/site/routes.ts).
const page = sitePage("ru", "licence");
export const generateMetadata = page.generateMetadata;
export default page.default;
