import { sitePage } from "@/components/site/site-page";

// Pagina del sito: qr, lingua it (fase 4, src/lib/site/routes.ts).
const page = sitePage("it", "qr");
export const generateMetadata = page.generateMetadata;
export default page.default;
