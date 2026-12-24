import { sitePage } from "@/components/site/site-page";

// Pagina del sito: licence, lingua de (licenze gratuite, src/lib/site/routes.ts).
const page = sitePage("de", "licence");
export const generateMetadata = page.generateMetadata;
export default page.default;
