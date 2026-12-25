import { sitePage } from "@/components/site/site-page";

// Pagina del sito: people, lingua it (menu «Per chi è», src/lib/site/routes.ts).
const page = sitePage("it", "people");
export const generateMetadata = page.generateMetadata;
export default page.default;
