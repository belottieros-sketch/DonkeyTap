import { sitePage } from "@/components/site/site-page";

// Pagina del sito: licence, lingua it (licenze gratuite, src/lib/site/routes.ts).
const page = sitePage("it", "licence");
export const generateMetadata = page.generateMetadata;
export default page.default;
