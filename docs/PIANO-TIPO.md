# Cambio del tipo di pagina — piano (approvato da Eros il 2026-12-24)

Richiesta di Eros del 2026-12-24: chi sbaglia tipo, o da persona apre un'attività,
cambia il tipo dalla pagina stessa senza ricrearla.

## Decisioni di Eros (2026-12-24)

- Le icone già messe **restano tutte**.
- Sfondo e colori **restano come sono**.
- Il tipo lo cambia **solo il titolare**.

## Cosa resta uguale

Indirizzo (`/p/…`), QR stampati (anche il QR Wi-Fi), statistiche, icone, logo, nome,
descrizione, sfondo, colori, barra, lingue, PIN, vetrina e stato (bozza o online).

## Cosa cambia

| Cosa | Effetto |
| --- | --- |
| Suggerimenti in «Icone» | Quelli del nuovo tipo (es. Ristorante: Menù, Prenota, Orari) |
| Diventa Casa vacanza | Arrivano le schede della guida (Wi-Fi, Check-in, Regole…), **nascoste**, solo se non c'è già un'icona uguale; la pagina resta sempre fuori da Google |
| Lascia Casa vacanza | Wi-Fi, codici e guida restano; le schede con password o codici restano sempre fuori da Google |
| Categoria | Si azzera (ogni categoria appartiene a un tipo) |

## Come si fa

- **Database**, migrazione `…_change_profile_template.sql`: `public.change_profile_template(profilo, modello)`, solo per il titolare (`is_org_owner`), modello attivo; aggiorna tipo e modello, azzera la categoria, aggiunge le schede del modello già complete (come `create_profile`) che mancano.
- **Editor**: nuova voce **«Tipo di pagina»** nella pagina del profilo, solo per il titolare → `/app/p/{id}/tipo`: i 5 tipi come in «Nuova pagina», quello attuale già scelto, una riga su cosa resta uguale, «Cambia tipo». Dopo il salvataggio torna alla pagina con «Tipo cambiato».
- Testi in 5 lingue; la pagina pubblica si aggiorna subito (`updateTag`).

## Test

- `db`: il titolare cambia il tipo; collaboratore ed estraneo no; le icone restano; Casa vacanza aggiunge la guida una volta sola; categoria azzerata.
- Playwright (360 px): Persona → Ristorante, i suggerimenti diventano quelli del ristorante, l'indirizzo non cambia; il collaboratore non vede la voce.

## Stato

Fatto: migrazione `…_change_profile_template.sql`, pagina `/app/p/{id}/tipo`, testi in 5 lingue, test `tests/db/change-template.rls.test.ts` e `tests/e2e/change-template.spec.ts`.
