import { sitePage } from "@/components/site/site-page";

// Pagina del sito: hotels, lingua ru (menu «Per chi è», src/lib/site/routes.ts).
const page = sitePage("ru", "hotels");
export const generateMetadata = page.generateMetadata;
export default page.default;
