import { sitePage } from "@/components/site/site-page";

// Pagina del sito: towns, lingua de (menu «Per chi è», src/lib/site/routes.ts).
const page = sitePage("de", "towns");
export const generateMetadata = page.generateMetadata;
export default page.default;
