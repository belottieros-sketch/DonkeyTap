import { sitePage } from "@/components/site/site-page";

// Pagina del sito: towns, lingua en (menu «Per chi è», src/lib/site/routes.ts).
const page = sitePage("en", "towns");
export const generateMetadata = page.generateMetadata;
export default page.default;
