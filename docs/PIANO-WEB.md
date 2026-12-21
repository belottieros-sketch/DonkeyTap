# Editor largo e schermata pubblica da PC

Piccola tappa tra T2 e T3, approvata da Eros il 2026-12-21. Fatta sul ramo `web-wide` il 2026-12-21, in prova da Eros dal computer.

## Decisioni

- **Editor su PC, solo pagina profilo** (dati e logo, icone, aspetto). Da 1024 px in su: modulo a sinistra, telefono a destra (fisso).
- **Anteprima mentre scrivi**: il telefono riflette lo stato del modulo prima del salvataggio (testi, icone, sfondo, tema, barra, logo scelto). Il salvataggio resta quello di oggi (Server Actions, RLS).
- Sotto 1024 px non cambia nulla: resta il link Anteprima.
- Elenco pagine, organizzazione e admin: una colonna, un po' più larga.
- **Schermata pubblica da PC, versione A (vetrina)**: sfondo del profilo sfocato a tutto schermo, telefono al centro, QR a lato con "Aprila sul telefono". Sul telefono identica a oggi.
- Il QR a lato punta all'indirizzo della pagina finché non c'è il dominio definitivo (T3): non è un QR da stampare.
- Dipendenza approvata: `qrcode` (SVG lato server), riusata in T3 per PNG, SVG e PDF.

## Test

- Playwright su schermo da PC: anteprima aggiornata mentre si scrive, nessuno scorrimento orizzontale, pagina pubblica in versione A.
- I test a 360 px restano verdi.

## Come è fatta

- Anteprima dal vivo: `src/app/app/p/[id]/layout.tsx`, `src/components/editor/live/`, `src/lib/editor/draft.ts` (logica pura, `tests/unit/editor-draft.test.ts`).
- Pagina pubblica: `DesktopAside` in `src/components/phone-screen/phone-screen.tsx`, QR in `screen-route.tsx`.
- La libreria `qrcode` porta con sé 28 pacchetti (soprattutto per il suo comando da terminale); si usa solo sul server, nel browser non arriva nulla.

## Prova dal computer

1. Apri l'editor da un computer (finestra larga almeno 1024 px) ed entra in una pagina: a destra c'è il telefono "Anteprima dal vivo".
2. In "Nome, descrizione e logo" scrivi un nome nuovo: il telefono cambia a ogni lettera, prima di salvare.
3. In "Aspetto" scegli un altro sfondo o tema: cambia subito.
4. In "Icone" aggiungi un'icona o una scheda con pulsanti: compare nel telefono mentre scrivi (le schede si vedono aperte).
5. Apri una pagina pubblicata (`/p/…`) dal computer: sfondo sfocato, telefono al centro, a destra il QR da inquadrare.
6. Rimpicciolisci la finestra sotto 1024 px: tutto torna come sul telefono.
