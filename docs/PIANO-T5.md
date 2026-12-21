# T5 – Guida casa, vetrina, QR Wi-Fi e Salva contatto

La tappa parte dalle **schede a blocchi** (richiesta di Eros del 2026-12-21: le schede
del Comune erano testi lunghi scritti a mano, difficili da leggere). Il resto della
tappa (C1–C4, G1, QR Wi-Fi, vCard) segue con un piano a parte.

## Schede a blocchi (C1) – decisioni di Eros

| Domanda | Risposta |
| --- | --- |
| Blocchi | Contatti, Orari, Calendario settimanale, Elenco e avvisi (più Testo libero) |
| Quando | All'inizio del T5 |
| Schede già scritte | Le converte Claude (esempi, Borza, Pontoglio) |
| Inserimento | Editor dal telefono |

## Cosa c'è

| Cosa | Dove |
| --- | --- |
| Schema | `src/lib/tiles/blocks.ts` (zod) e `public.is_valid_panel_blocks` (migrazione `…_t5_panel_blocks.sql`); `tiles.config.blocks`, al massimo 20 blocchi. Testo e blocchi facoltativi (`…_t5_panel_optional_content.sql`): una scheda nuova nasce vuota |
| Tipi | `contacts` (telefono, WhatsApp, email, sito; nota facoltativa), `hours` (fino a 4 periodi con date "MM-DD", anche a cavallo dell'anno; giorno con `[]` = chiuso), `weekly` (giorno, voce, colore), `list`, `notice` (`info`/`warning`), `text` |
| Vista pubblica | `src/components/phone-screen/blocks-view.tsx` dentro `PanelScreen`. Aperto/chiuso, periodo in corso e Oggi/Domani nel fuso dell'organizzazione, letti dopo `io()` (`renderNow` in `opening-status.tsx`); finché non arrivano si vede il blocco senza evidenziazioni |
| Editor | `/app/p/{id}/scheda/{icona}` (elenco, sposta, aggiungi), `…/nuovo/{tipo}` e `…/{n}` (un blocco per pagina); logica in `src/lib/editor/blocks.ts`, azioni in `src/app/app/block-actions.ts`. Una scheda nuova porta subito ai blocchi; "Nome, testo e pulsanti" resta nella pagina dell'icona |
| Lingue | Si scrive nella lingua predefinita del profilo; le traduzioni già salvate restano se il blocco e la voce stanno nella stessa posizione |
| Test | `tests/unit/blocks.test.ts`, `tests/unit/editor-blocks.test.ts`, `tests/db/t5-blocks.rls.test.ts` (due account), `tests/e2e/blocks.spec.ts` (360 px, italiano e russo) |

## Conversioni

- Esempi (`supabase/seed.sql`): Comune di esempio a blocchi, con una scheda Residuos nuova.
- Borza (`supabase/demo/borza.sql`): la scheda Emergenze diventa contatti da toccare.
- Pontoglio: `docs/conversioni/pontoglio-blocchi.sql`, **da eseguire solo con l'ok di Eros**
  sul Supabase di prova (SQL Editor → incolla → Run), dopo che le migrazioni T5 sono su `main`.
  Non è in `supabase/demo/`, quindi il CI non lo carica.

## Da decidere

- Numeri brevi che iniziano con 0 (in Spagna 091, 092 Polizia locale, 061): oggi il database
  li rifiuta (`…_t2_short_numbers.sql`, numeri brevi da 1 a 9). Per Tenerife servirebbero.

## Prova dal telefono

1. Editor → la pagina del Comune → Icone → Aggiungi → Scheda; nome "Prova", testo vuoto, Salva.
2. Si apre "Blocchi della scheda": Aggiungi → Contatti, un numero con +39; Salva.
3. Aggiungi → Orari, due giorni con orari; Aggiungi → Calendario settimanale con un colore.
4. Vedi la scheda: tocca il numero (si apre la chiamata), controlla "Aperto ora / Chiuso ora".
5. Cambia lingua in fondo alla pagina pubblica: i giorni e "Chiuso" sono tradotti.

## Esito

- 2026-12-21: in `main`; conversione di Pontoglio eseguita da Eros sul Supabase di prova; provata dal telefono: "molto meglio, più pulito e più semplice anche per i meno giovani".
