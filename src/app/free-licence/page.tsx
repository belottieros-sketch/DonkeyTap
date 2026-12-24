import { sitePage } from "@/components/site/site-page";

// Pagina del sito: licence, lingua en (licenze gratuite, src/lib/site/routes.ts).
const page = sitePage("en", "licence");
export const generateMetadata = page.generateMetadata;
export default page.default;
