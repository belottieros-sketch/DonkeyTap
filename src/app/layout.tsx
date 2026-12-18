import type { Metadata, Viewport } from "next";

import "./globals.css";

export const metadata: Metadata = {
  title: "DonkeyTap",
  description: "Inquadra, tocca, apri.",
  // Ambiente di prova: niente indicizzazione finché non c'è il dominio definitivo.
  robots: { index: false, follow: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0b0c" },
  ],
};

// La lingua dell'interfaccia (es, en, it, de, ru) arriva in T1: per ora la pagina
// di prova è in italiano.
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="it" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
