import type { Metadata, Viewport } from "next";
import { Inter } from "next/font/google";

import { AppRuntime } from "@/components/guest/app-runtime";

import "./globals.css";

// Inter ospitato da noi: next/font scarica il font in fase di build e lo serve
// dal nostro dominio. Si precarica solo il latino: gli altri sottoinsiemi
// (cirillico per il russo, latino esteso) sono comunque nel CSS e il browser
// li scarica solo se la pagina li usa (fase 6 del sito, velocità).
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "DonkeyTap",
  description: "Inquadra, tocca, apri.",
  // Ambiente di prova: niente indicizzazione finché non c'è il dominio definitivo.
  robots: { index: false, follow: false },
  // Web app sulla schermata Home (T5.5): icona e nome anche su iPhone.
  appleWebApp: { capable: true, title: "DonkeyTap", statusBarStyle: "default" },
  // La favicon (cuscino con l'asino di Eros) viene da src/app/favicon.ico; qui la versione grande.
  icons: { icon: [{ url: "/icon.png", type: "image/png", sizes: "192x192" }], apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0c" },
  ],
};

// La lingua della schermata pubblica è sul suo contenitore (attributo lang),
// scelta per ogni visitatore; qui resta quella della pagina di prova.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="it" className={`${inter.variable} h-full antialiased`}>
      <body className="min-h-full">
        {children}
        <AppRuntime />
      </body>
    </html>
  );
}
