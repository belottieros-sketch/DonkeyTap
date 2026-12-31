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

## Stili, menù pronti e menù già online (decisioni di Eros del 2026-12-25)

Il menù non deve essere «tutto scritto a testo». Piano e schema approvati il 2026-12-25 dopo le bozze dei 4 stili. In `main` il 2026-12-25 e provato da Eros dal telefono (menù pronto, 4 stili, link al menù online).

| Parte | Dove |
| --- | --- |
| 4 stili (`menus.style`) | `elegant` classico elegante (niente immagini, puntini fino al prezzo), `icons` icone per categoria (righe con miniatura o disegno, predefinito), `cards` schede con foto grande, `grid` griglia di foto (il piatto si apre in una finestra con il `popover` del browser, senza JavaScript). Scelta nell'editor in «Aspetto del menù» |
| Categorie | `menu_categories` (migrazione `…_menu_styles.sql`): chiave, disegno, nomi in 5 lingue, parole per riconoscerle. `menu_sections.category` scelta nella pagina della sezione; vuota = indovinata dal nome in qualsiasi lingua (`guess_menu_category`: «Pizze», «Pizzas», «Пицца» → pizza). Dati, si ampliano senza codice |
| Disegni | `src/components/phone-screen/menu-art.tsx` (icone lucide piatte con gradiente, come le icone della schermata): accanto alle sezioni e al posto della foto mancante |
| Menù pronti | `menu_presets` (italiano, pizzeria, pesce e tapas, bar e caffetteria, cocktail bar), in 5 lingue, allergeni segnati, **senza prezzi**; `apply_menu_preset` tiene solo le lingue della pagina e sostituisce sezioni e piatti (con piatti già presenti chiede la conferma) |
| Foglio più facile | colonna facoltativa «Categoria» (chiave o nome; non è più un sinonimo di «Sezione»), foglio «Istruzioni» in 5 passaggi, righe d'esempio da sostituire |
| Menù già online | l'icona `menu` con `config = {"url": "https://…"}` apre quella pagina e conta come menù; un QR che punta al menù porta lì. Nel piano era `menus.external_url`: sta nella configurazione dell'icona perché la schermata la riceve con le altre icone. «Mostra i piatti caricati qui» toglie il link |
| Esempio | la Trattoria del seed ha un menù vero (4 sezioni con categoria, prezzi, allergeni, un piatto esaurito) |
| Test | `tests/db/menu-styles.rls.test.ts` (due account), `tests/unit/menu-sheet.test.ts` (Categoria), `tests/e2e/menu.spec.ts` (menù pronto, griglia, categoria, link) |

## Prova dal telefono

1. Accedi a `/app`, apri la pagina di un ristorante → **Icone** → **Aggiungi un'icona** → **Menù**, nome «Carta», **Salva**.
2. Si apre la pagina del menù: tocca **Modello Excel**, aprilo nel telefono (o al computer), scrivi due o tre piatti, aggiungi la colonna «Piatto (EN)» per l'inglese.
3. **Carica il foglio**: controlla il riassunto («2 sezioni, 5 piatti»). Prova anche un prezzo sbagliato: compare l'errore con il numero di riga.
4. **Conferma e sostituisci**. Segna un piatto **Esaurito**, apri un piatto e aggiungi una foto.
5. **Vedi il menù**, poi la pagina pubblica: `/p/{slug}` → icona Carta; cambia lingua con `?lang=en` e `?lang=ru`; apri **Allergeni** e nascondi un allergene.
6. Nella pagina del menù prova i 4 stili in **Aspetto del menù** (Salva, poi **Vedi il menù**); in un menù vuoto prova **Parti da un menù pronto**; in **Hai già un menù online?** incolla un link e controlla che l'icona apra quella pagina, poi **Mostra i piatti caricati qui**.

## Chiusura

Fatta quando un locale reale carica il suo menù e lo consulta in due lingue (prova di Eros).

## Chiusura (2026-12-31)

Prova con un locale reale fatta da Eros: T4 chiusa (R1–R4).
