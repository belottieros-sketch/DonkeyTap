import { sitePage } from "@/components/site/site-page";

// Pagina del sito: businesses, lingua it (menu «Per chi è», src/lib/site/routes.ts).
const page = sitePage("it", "businesses");
export const generateMetadata = page.generateMetadata;
export default page.default;
