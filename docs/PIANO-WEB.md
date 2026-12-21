# Editor largo e schermata pubblica da PC

Piccola tappa tra T2 e T3, approvata da Eros il 2026-12-21. Parte dopo la chiusura di T2.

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
