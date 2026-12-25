import { sitePage } from "@/components/site/site-page";

// Pagina del sito: people, lingua de (menu «Per chi è», src/lib/site/routes.ts).
const page = sitePage("de", "people");
export const generateMetadata = page.generateMetadata;
export default page.default;
