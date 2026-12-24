import { sitePage } from "@/components/site/site-page";

// Pagina del sito: licence, lingua es (licenze gratuite, src/lib/site/routes.ts).
const page = sitePage("es", "licence");
export const generateMetadata = page.generateMetadata;
export default page.default;
