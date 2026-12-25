import { sitePage } from "@/components/site/site-page";

// Pagina del sito: towns, lingua es (menu «Per chi è», src/lib/site/routes.ts).
const page = sitePage("es", "towns");
export const generateMetadata = page.generateMetadata;
export default page.default;
