import { sitePage } from "@/components/site/site-page";

// Pagina del sito: qr, lingua en (fase 4, src/lib/site/routes.ts).
const page = sitePage("en", "qr");
export const generateMetadata = page.generateMetadata;
export default page.default;
