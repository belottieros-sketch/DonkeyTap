import { sitePage } from "@/components/site/site-page";

// Pagina del sito: custom, lingua es (menu «Per chi è», src/lib/site/routes.ts).
const page = sitePage("es", "custom");
export const generateMetadata = page.generateMetadata;
export default page.default;
