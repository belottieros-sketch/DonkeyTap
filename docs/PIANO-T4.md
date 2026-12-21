# T4 — Menù con allergeni e 5 lingue (R1–R4)

Piano approvato da Eros il 2026-12-21 ("Approvo il piano T4"). Ramo `t4-menu`.

## Decisioni

| Domanda | Scelta di Eros |
| --- | --- |
| Come si inserisce il menù | Foglio (Excel o CSV) **e** editor dal telefono |
| Formati | `.xlsx` e `.csv` (dipendenza `read-excel-file` approvata) |
| Lingue | Colonne facoltative nel foglio, es. «Piatto (EN)»; senza traduzione si mostra la lingua predefinita del profilo |
| Schede di testo già esistenti | Restano come sono; il menù è un tipo di icona nuovo (`menu`) |

## Cosa c'è

| Parte | Dove |
| --- | --- |
| Database | migrazione `…_t4_menus.sql`: `allergens` (14 allergeni UE, nomi in 5 lingue, mai tradotti in automatico), `menus`, `menu_sections`, `menu_items`, tipo di icona `menu`, limiti 40 sezioni e 400 piatti, RLS, `replace_menu`, `get_public_menu`, `get_preview_menu`, bucket `menu-photos` (2 MB) e `menu-files` (PDF 10 MB) |
| Foglio | `src/lib/menu/sheet.ts` (lettura pura: titoli in 5 lingue e sinonimi, prezzi `12,50`/`12.50`/`€ 12`, allergeni per numero o per nome, Sì/No); modelli in `public/modelli/menu-{lingua}.xlsx/.csv` generati da `npm run menu:templates` |
| Editor | `/app/p/{id}/menu/{icona}`: modello da scaricare, lettura del file **nel telefono**, riassunto ed errori riga per riga, sostituzione solo con "Conferma"; sezioni (`…/sezione/{id}`) e piatti (`…/piatto/{id}` o `nuovo`) con prezzo, allergeni, disponibile, foto ridotta a 800 px; esaurito con un tocco dall'elenco; PDF facoltativo (R2); nota in fondo. Azioni in `src/app/app/menu-actions.ts` |
| Schermata pubblica | `/p/{slug}/i/{icona}`: `MenuView` (`src/components/phone-screen/menu-view.tsx`): sezioni ferme in alto, prezzo nella valuta dell'organizzazione, allergeni numerati con legenda, filtro "nascondi i piatti con…" (`menu-filter.tsx`, solo CSS), esauriti in grigio, Chiama/WhatsApp (R3) e Instagram (R4) se il profilo li ha |
| QR | un QR di campagna può aprire direttamente il menù |
| Test | `tests/db/t4-menus.rls.test.ts` (due account), `tests/unit/menu-sheet.test.ts`, `tests/e2e/menu.spec.ts` (360 px, italiano e russo, filtro, esaurito, secondo account) |

## Prova dal telefono

1. Accedi a `/app`, apri la pagina di un ristorante → **Icone** → **Aggiungi un'icona** → **Menù**, nome «Carta», **Salva**.
2. Si apre la pagina del menù: tocca **Modello Excel**, aprilo nel telefono (o al computer), scrivi due o tre piatti, aggiungi la colonna «Piatto (EN)» per l'inglese.
3. **Carica il foglio**: controlla il riassunto («2 sezioni, 5 piatti»). Prova anche un prezzo sbagliato: compare l'errore con il numero di riga.
4. **Conferma e sostituisci**. Segna un piatto **Esaurito**, apri un piatto e aggiungi una foto.
5. **Vedi il menù**, poi la pagina pubblica: `/p/{slug}` → icona Carta; cambia lingua con `?lang=en` e `?lang=ru`; apri **Allergeni** e nascondi un allergene.

## Chiusura

Fatta quando un locale reale carica il suo menù e lo consulta in due lingue (prova di Eros).
