# Piano T1: schermata pubblica (da confermare)

2026-12-18 · proposta di Claude Code. Nessun codice scritto.

**Obiettivo (CLAUDE.md):** schermata pubblica con dati di esempio, temi e 5 modelli (ristorante, casa, Comune, persona, azienda).
**Fatta quando:** a 360 px nessuno scorrimento orizzontale, anche con testi in russo.

## Scelta di fondo: dati nel database fin da T1

La schermata legge profili, schermate e icone **dal database** (dati di esempio caricati con `seed.sql`), non da file nel codice. Così:

- vale la regola "dati, non codice": tipi, categorie, modelli e temi sono righe modificabili;
- in T2 l'editor modifica gli stessi dati che la schermata già mostra, senza riscrivere nulla;
- le regole RLS e la funzione pubblica si provano da subito con i test a due account.

Alternativa scartata: dati finti in file JSON in T1 e database in T2. Si fa prima, ma in T2 la schermata va ricollegata.

## Cosa costruisco

### 1. Database (migrazione T1)

Le tabelle dello schema della proposta T0 (sezione 4), solo quelle che servono alla schermata:

| Tabella | Contenuto |
| --- | --- |
| `profile_types`, `categories` | I 5 tipi e alcune categorie (bar, pizzeria, appartamento…), nomi nelle 5 lingue |
| `themes` | 6–8 temi predefiniti (colori chiaro/scuro, forma delle icone) |
| `templates` | I 5 modelli: schermate e icone iniziali in JSON |
| `profiles` | Organizzazione, tipo, categoria, slug, stato, tema e colori propri, lingua predefinita e lingue attive, nome e descrizione per lingua, orari facoltativi, `verified`, `founder` |
| `screens` | Profilo, nome, `default` / `direct_guest`, token casuale per le schermate non predefinite, avviso (widget) per lingua |
| `tiles` | Schermata, tipo, etichette per lingua, icona, configurazione validata, posizione, visibile, nella barra in basso |
| `slug_history` | Vecchi slug che reindirizzano al nuovo |

- I visitatori **non leggono le tabelle**: la schermata passa da una funzione `get_public_screen(slug, token, lingua)` che restituisce solo profili `published` e solo campi pubblici.
- `verified`, `founder` e `suspended` non sono modificabili dal titolare (permessi per colonna, come `platform_role` in T0).
- Rimandati: `qr_codes` ed `events` (T3), `tile_secrets` e PIN (T5).

### 2. Schermata `/p/{slug}`

Dall'alto, come da CLAUDE.md:

1. **Intestazione**: sfondo, logo o foto, nome, una riga di descrizione, stato aperto/chiuso calcolato dagli orari nel fuso dell'organizzazione.
2. **Widget**: in T1 solo un avviso di testo (menù del giorno, concorsi e rifiuti sono di Fase 2).
3. **Griglia** a 4 colonne con il nome sotto ogni icona, scorrimento **verticale** (decisione D3).
4. **Barra fissa** con al massimo 4 azioni: Chiama, WhatsApp, Condividi (condivisione del telefono, oppure copia del link). **Salva** compare in T5 con la vCard: in T1 non la mostro, per non avere un tasto che non fa nulla.

Tipi di icona attivi in T1: **link esterno**, **contatto** (telefono, WhatsApp, email, mappa), **pannello** (testo interno con tasto indietro), **file** (PDF). Wi-Fi e codici arrivano in T5 insieme al PIN; il modulo in Fase 2.

Link ammessi solo `https`, `tel`, `mailto`, `wa.me`/WhatsApp e mappe: controllo nel database e nel codice.

### 3. Temi

- Temi predefiniti più un colore principale scelto dal titolare.
- Chiaro e scuro secondo il telefono del visitatore.
- **Correzione automatica del contrasto**: se testo e sfondo scendono sotto il livello WCAG AA (4,5:1), il colore viene schiarito o scurito finché è leggibile.
- Animazione breve all'apertura delle icone, spenta con "riduci movimento".

### 4. Lingue

- `next-intl` per i testi dell'interfaccia nelle 5 lingue (file in `messages/`).
- Lingua del visitatore dal browser, con selettore in pagina; preferenza salvata solo come cookie tecnico. Contenuti del profilo nella lingua scelta, altrimenti nella lingua predefinita del profilo.
- Font con caratteri cirillici, provato con testi russi lunghi.

### 5. I 5 modelli e i dati di esempio

Un profilo di esempio pubblicato per ogni modello, con nomi **chiaramente inventati** (nessun locale reale):

| Modello | Esempio | Icone tipiche |
| --- | --- | --- |
| Ristorante | "Trattoria del Molo (esempio)" | Menù (pannello), Prenota, Asporto, Instagram, Mappa, TheFork |
| Casa vacanza | "Casa Atlántico (esempio)" | Arrivo e partenza, Regole, Elettrodomestici, Emergenze, Consigli; due schermate: Piattaforme (senza inviti a prenotare, C3) e Ospiti diretti |
| Comune | "Comune di Esempio" | Uffici e orari, Numeri utili, Avvisi, Sito |
| Persona | "Laura Esempio" | Telefono, WhatsApp, Email, LinkedIn, Instagram |
| Azienda | "Solar Esempio S.L." | Brochure (file), Sito, Richiedi preventivo (email), Mappa |

Più due profili di prova per gli stati: uno **sospeso** e uno **vuoto**.

### 6. Stati

Caricamento (scheletro della schermata), profilo vuoto, sospeso, non trovato, connessione assente (avviso in pagina quando il telefono è offline; la pagina che funziona del tutto offline richiede la web app installabile di Fase 2).

### 7. Test

- **Vitest (logica):** correzione del contrasto, aperto/chiuso con fusi e mezzanotte, validazione delle icone e dei link, scelta della lingua.
- **Vitest (database, due account):** i visitatori non leggono le tabelle; `get_public_screen` non restituisce bozze, profili sospesi né la schermata Ospiti diretti senza token; il titolare non si imposta `verified`/`founder`.
- **Playwright a 360 px:** i 5 modelli × 5 lingue senza scorrimento orizzontale (criterio di T1), aree toccabili ≥ 44 px, stati, barra in basso, pannello con tasto indietro, tema scuro.
- **Accessibilità automatica** con axe (se approvato).

### 8. Prova dal telefono

Istruzioni con i 5 indirizzi di esempio su `donkeytap.vercel.app/p/…`, più quelli degli stati.

## Fuori da T1

Editor e accesso (T2), QR (T3), menù con allergeni (T4), Wi-Fi, PIN e vCard (T5), statistiche (T6), sottodomini `{slug}.donkeytap.com` (quando il dominio è comprato).

## Decisioni di Eros (2026-12-18)

1. **Schema confermato:** la schermata legge dal database già in T1, con dati di esempio inventati.
2. **Dipendenze approvate:** `lucide-react` (icone), `@axe-core/playwright` (test di accessibilità).
3. **Font:** Inter, ospitato da noi tramite `next/font`, con sottoinsieme cirillico.
4. **Migrazioni:** applicate in automatico da GitHub Actions a ogni unione in `main` (servono 3 segreti nel repository).
