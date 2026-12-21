import type { MetadataRoute } from "next";

/**
 * Web app installabile (T5.5, W1/W2): dalla schermata Home si apre la rubrica
 * (o la pagina per entrare, se l'ospite non è collegato).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/rubrica",
    name: "DonkeyTap",
    short_name: "DonkeyTap",
    description: "Le pagine che hai salvato, sempre a portata di mano.",
    start_url: "/rubrica",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#ffffff",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
