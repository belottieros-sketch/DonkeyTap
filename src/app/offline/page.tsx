import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "DonkeyTap", robots: { index: false, follow: false } };

// Senza connessione (T5.5): la mostra il service worker quando una pagina non
// è mai stata vista. Statica, in tutte le lingue insieme: non sa chi la legge.
const TEXTS = [
  ["es", "Sin conexión", "Las páginas que ya has abierto funcionan también así.", "Abrir mi agenda"],
  ["en", "You're offline", "Pages you have already opened still work.", "Open my address book"],
  ["it", "Sei senza connessione", "Le pagine che hai già aperto funzionano anche così.", "Apri la rubrica"],
  ["de", "Keine Verbindung", "Bereits geöffnete Seiten funktionieren trotzdem.", "Adressbuch öffnen"],
  ["ru", "Нет подключения", "Уже открытые страницы работают и без сети.", "Открыть контакты"],
] as const;

export default function Offline() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col justify-center gap-6 px-6 py-12" data-testid="offline">
      {/* eslint-disable-next-line @next/next/no-img-element -- logo SVG statico */}
      <img src="/brand/donkeytap.svg" alt="DonkeyTap" className="h-auto w-48 dark:hidden" />
      {/* eslint-disable-next-line @next/next/no-img-element -- logo SVG statico */}
      <img src="/brand/donkeytap-negativo.svg" alt="DonkeyTap" className="hidden h-auto w-48 dark:block" />
      {TEXTS.map(([lang, title, body, link]) => (
        <section key={lang} lang={lang} className="flex flex-col gap-1">
          <h2 className="font-bold">{title}</h2>
          <p className="text-muted">{body}</p>
          <Link href="/rubrica" className="font-semibold underline">
            {link}
          </Link>
        </section>
      ))}
    </main>
  );
}
