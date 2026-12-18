# DonkeyTap: proposta per T0 (da confermare)

2026-12-01 · bozza di Claude Code, in risposta a PRIMO-MESSAGGIO.txt. Nessun codice scritto.

## 1. Cosa ho capito

- DonkeyTap è un'unica web app (Next.js + Supabase su Vercel). Un QR permanente apre nel browser la "schermata del telefono" di un profilo: intestazione, widget facoltativo, griglia di icone a 4 colonne, barra con al massimo 4 azioni.
- Tutti i tipi di profilo (ristorante, casa, Comune, persona, azienda) usano lo stesso sistema. Tipi, modelli, piani e prezzi sono dati nel database, non codice. Ogni profilo appartiene a un'organizzazione.
- La Fase 1 serve a mettere QR veri in ristoranti e case di Tenerife Sud: editor dal telefono, QR permanente, menù con allergeni, guida casa con due schermate (Piattaforme / Ospiti diretti), vCard, 5 lingue, statistiche anonime, bozze regalo, referral, admin. Pagamenti dalla Fase 2.
- Vincoli forti: il QR stampato non cambia e non si spegne; niente download; niente IP né cookie di profilazione; RLS e test con due account a ogni tappa; nessun valore legato a Tenerife nel codice.
- Si lavora una tappa alla volta (T0 → T6). Ogni tappa chiude con test verdi, lint e tipi puliti, e una prova dal telefono.

## 2. Contraddizioni, rischi e domande che bloccano T0–T2

### Contraddizioni tra i documenti

| # | Dove | Problema | Proposta |
| --- | --- | --- | --- |
| K1 | SPEC "Back-end" vs CLAUDE.md "Stack" | La SPEC marca lo stack come *scelte proposte*; CLAUDE.md lo dà per deciso | Confermare lo stack così com'è |
| K2 | Tabelle CLAUDE.md vs SPEC | CLAUDE.md non ha `users` né `profile_members`; la SPEC sì. Il "Collaboratore" è per profilo nella SPEC, per organizzazione (`editor`) in CLAUDE.md | Fase 1: ruoli solo a livello di organizzazione (`owner`, `editor`). `profile_members` quando un'organizzazione avrà più profili e persone diverse (agenzie, Fase 2) |
| K3 | `qr_codes` | CLAUDE.md: "schermata **o** pannello"; SPEC: "schermata **e** pannello" | Schermata obbligatoria, pannello (icona di contenuto interno) facoltativo |
| K4 | Principio 4 vs campo `attivo` e cancellazione account | Il QR "non si spegne", ma esiste `attivo`, la sospensione e la cancellazione dell'account (GDPR) | Il codice non viene mai cancellato né riassegnato. Se il QR è disattivato, il profilo sospeso o l'account cancellato, `/q/` mostra una pagina neutra "non disponibile", mai un 404 né il contenuto di altri |
| K5 | T1 "nessuno scorrimento orizzontale" vs griglia "più pagine con scorrimento" | Le pagine di icone a scorrimento laterale sono uno scorrimento orizzontale | Vedi domanda D3 |
| K6 | Dominio nel QR: paese dell'**organizzazione** (CLAUDE.md) o del **profilo** (SPEC, regole .ch) | Un'agenzia svizzera con case in Spagna? | Il dominio si fissa **sul singolo QR al momento della creazione** (campo `domain`), dedotto dal paese dell'organizzazione. Un QR stampato non può cambiare dominio |
| K7 | SPEC: "Acquisto proposto: .com + .app + .es"; decisioni: ".com, .ch, poi .it, .es, .uk" | Liste diverse | Vale la tabella "Decisioni aperte" (deciso). Non blocca T0–T2 |
| K8 | Rotte: `/app` (SPEC) vs `app.donkeytap.com` (CLAUDE.md) | Entrambe | Un'unica app: in locale e nelle anteprime percorsi (`/app`, `/p/{slug}`); in produzione il middleware traduce sottodomini e percorsi |
| K9 | "Dati, non codice" vs tabelle minime | Servono 5 modelli in T1, ma mancano tabelle per tipi, categorie e modelli | Aggiungere `profile_types`, `categories`, `templates` (vedi schema) |
| K10 | Tipo d'icona "Modulo" in Fase 1 | Nessun requisito di Fase 1 usa un modulo (R7, C5 sono Fase 2) | Prevedere il tipo nello schema, non implementarlo prima della Fase 2 |
| K11 | PRIMO-MESSAGGIO.txt vs messaggio dentro la SPEC | Il secondo chiede di proporre un CLAUDE.md, che esiste già | Seguo il file .txt e CLAUDE.md |

### Rischi tecnici

1. **Fuga di Wi-Fi e codici dal database.** Se il browser legge le tabelle con la chiave pubblica di Supabase, la configurazione JSON delle icone (password Wi-Fi, codici d'accesso, PIN) è leggibile da chiunque. **Proposta:** i visitatori non leggono mai le tabelle direttamente; la schermata pubblica passa da una funzione lato server che restituisce solo i campi pubblici. I segreti stanno in una tabella separata (`tile_secrets`) che nessuna regola RLS rende leggibile ai visitatori, e si mostrano solo dopo il PIN.
2. **La schermata Ospiti diretti diventa indovinabile** se `/q/{code}` reindirizza a un indirizzo con lo slug. **Proposta:** ogni schermata non predefinita ha un token casuale proprio (`/p/{slug}/s/{token}`), con `noindex`.
3. **Campi da admin modificabili dal titolare.** RLS lavora per riga: senza altri controlli un titolare potrebbe impostarsi `verified`, `founder` o togliersi `suspended`. **Proposta:** permessi per colonna e un trigger che blocca quei campi a chi non è admin, con un test dedicato.
4. **Statistiche gonfiate.** Le anteprime di WhatsApp, iMessage e dei social "aprono" il link `/q/` e conterebbero come scansioni. **Proposta:** escludere i bot noti dallo user-agent e salvare solo contatori per giorno (vedi `events`).
5. **Email di accesso.** L'invio email predefinito di Supabase ha limiti bassissimi e non va bene per i clienti. Serve Resend (o simile) già in T2, con un dominio mittente verificato. Senza dominio comprato si usa un dominio di prova.
6. **Vercel Hobby non è per uso commerciale.** Va bene per T0–T6 in prova; per i clienti veri serve Pro (20 USD/mese). Le anteprime Vercel sono protette da login per impostazione: per provarle dal telefono va disattivata la protezione sulle anteprime oppure si usa l'indirizzo di produzione di prova.
7. **Supabase gratuito si sospende dopo 7 giorni di inattività:** l'indirizzo di prova di T0 può smettere di rispondere. Va bene per sviluppare.
8. **Regione.** Vercel esegue le funzioni negli USA per impostazione. **Proposta:** Supabase a Francoforte (eu-central-1) e funzioni Vercel nella stessa regione (fra1), per latenza e dati in UE.
9. **Limite di richieste** (accesso, PIN, caricamenti) senza aggiungere servizi: **proposta** di un limitatore su tabella Postgres in Fase 1; Redis esterno solo se serve.
10. **Slug e sottodomini.** Lo slug diventa un sottodominio: solo `a-z`, `0-9`, `-`, massimo 63 caratteri, più una lista di nomi riservati (`app`, `www`, `api`, `admin`, `q`, `p`, `mail`, `partner`, `status`…). Nomi di Comuni e marchi noti restano bloccati fino alla verifica (rischio imitazioni).
11. **Bozze regalo (T6).** La bozza nasce nell'organizzazione dell'agente e passa a quella del titolare al riscatto: lo schema di T2 deve permettere il trasferimento senza perdere i QR. Lo prevedo da subito.
12. **Vercel registra gli IP nei propri log** anche se `events` non li salva. Va scritto nell'informativa privacy (testo del legale).

### Domande che bloccano

Risposte di Eros del 2026-12-01:

- **D1. Dove vive il codice:** repository GitHub privato, collegato alla sessione cloud.
- **D2. Accesso del titolare:** codice di 6 cifre via email (Supabase Auth OTP + Resend).
- **D3. Molte icone:** griglia a scorrimento verticale, niente pagine laterali. *Sostituita il 2026-12-18 dalla griglia 4×6 a pagine (`docs/PIANO-GRAFICA.md`): scorrono solo le pagine dentro la griglia, la pagina intera non scorre di lato.*
- **D4. Dipendenze:** approvate tutte quelle della tabella in fondo (T0–T3).

Decisioni minori, con proposta che vale se non dici altro:

- Statistiche come contatori giornalieri, senza ora né dati del dispositivo.
- Schermate predefinite dei ristoranti indicizzabili dai motori; case vacanza, schermate Ospiti diretti e contenuti protetti con `noindex`.
- Lingua del visitatore dedotta dal browser, con selettore e preferenza salvata solo come cookie tecnico.
- Stato aperto/chiuso calcolato da orari settimanali facoltativi, nel fuso dell'organizzazione, con interruttore manuale.
- Widget di Fase 1: solo un avviso di testo.
- `entitlements` e piani creati in T6 (in Fase 1 nessuna funzione è a pagamento).

## 3. Struttura delle cartelle

```
DonkeyTap/
├─ CLAUDE.md
├─ .env.example              # solo nomi delle variabili, nessun valore
├─ docs/                     # SPEC, analisi, proposte di tappa
├─ supabase/
│  ├─ config.toml
│  ├─ migrations/            # SQL versionato, una migrazione per modifica
│  ├─ seed.sql               # tipi, categorie, 5 modelli, dati di esempio
│  └─ tests/                 # test RLS (pgTAP o Vitest con due account)
├─ messages/                 # testi dell'interfaccia: es, en, it, de, ru
├─ public/
├─ src/
│  ├─ app/
│  │  ├─ (public)/p/[slug]/            # schermata pubblica
│  │  ├─ (public)/p/[slug]/s/[token]/  # schermate non predefinite
│  │  ├─ q/[code]/route.ts             # registra la scansione e apre la destinazione
│  │  ├─ app/                          # editor del titolare (T2)
│  │  ├─ admin/                        # (T6)
│  │  ├─ claim/[code]/                 # (T6)
│  │  └─ api/
│  ├─ components/
│  │  ├─ phone-screen/       # intestazione, widget, griglia, barra
│  │  └─ editor/
│  ├─ lib/
│  │  ├─ supabase/           # client server, browser, admin (solo server)
│  │  ├─ tiles/              # schemi di validazione per tipo d'icona, link ammessi
│  │  ├─ theme/              # temi e correzione del contrasto
│  │  ├─ i18n/
│  │  ├─ qr/                 # generazione codici e file (T3)
│  │  └─ env.ts              # lettura e controllo delle variabili d'ambiente
│  └─ middleware.ts          # sottodomini → percorsi, lingua
├─ tests/
│  ├─ unit/                  # Vitest
│  └─ e2e/                   # Playwright, telefono 360 px
└─ .github/workflows/ci.yml  # lint, tipi, test a ogni push
```

## 4. Schema dei dati T0–T3 (proposta)

Convenzioni: chiavi `uuid`, `created_at` / `updated_at` ovunque; testi multilingua in `jsonb` del tipo `{"es": "...", "en": "..."}` con controllo che la lingua predefinita sia presente; RLS attivo su ogni tabella.

### Configurazione (dati, non codice; lettura pubblica, scrittura solo admin)

| Tabella | Campi | Note |
| --- | --- | --- |
| `profile_types` | `key` (`restaurant`, `rental`, `municipality`, `person`, `business`), nomi per lingua, attivo | |
| `categories` | `key`, tipo, nomi per lingua | Es. bar, pizzeria; servono a modelli e statistiche |
| `templates` | `key`, tipo, nomi per lingua, `definition` jsonb (schermate e icone iniziali), attivo | I 5 modelli di T1 |
| `tile_types` | `key` (`link`, `contact`, `panel`, `file`, `wifi`, `form`), attivo | La validazione della configurazione resta nel codice, per tipo |

### Utenti e organizzazioni

| Tabella | Campi | Note |
| --- | --- | --- |
| `user_settings` | `user_id` → `auth.users`, lingua dell'interfaccia, `platform_role` (`user`, `admin`) | È la `users` della SPEC. `platform_role` modificabile solo da admin |
| `organizations` | nome, `country` (ISO, predefinito `ES`), `timezone` (`Atlantic/Canary`), `currency` (`EUR`) | Dati di fatturazione in Fase 2 |
| `organization_members` | organizzazione, utente, `role` (`owner`, `editor`); unico per coppia | Almeno un `owner` per organizzazione |

### Profili e schermate

| Tabella | Campi | Note |
| --- | --- | --- |
| `profiles` | organizzazione, tipo, categoria, `slug` unico, `status` (`draft`, `published`, `suspended`), `theme` jsonb, `default_language`, `languages[]`, nome e descrizione per lingua, logo, sfondo, `opening_hours` jsonb facoltativo, `verified`, `founder` | `verified`, `founder`, `suspended` solo admin |
| `slug_history` | profilo, vecchio slug, data | Il vecchio sottodominio reindirizza al nuovo e non si riassegna per 12 mesi |
| `screens` | profilo, nome, `audience` (`default`, `direct_guest`), `access_token` casuale (nullo per `default`), `pin_hash` facoltativo, `notice` (widget) per lingua | Una sola `default` per profilo. PIN **hash**, non cifrato: serve solo a verificarlo |
| `tiles` | schermata, `type`, etichette per lingua, icona (predefinita o file caricato), `config` jsonb validato per tipo, `position`, `visible`, `in_action_bar` | Massimo 4 icone nella barra (controllo nel database) |
| `tile_secrets` | icona, `secret` jsonb (password Wi-Fi, codici) | Mai leggibile dai visitatori; restituita dal server solo dopo il PIN |

### QR e statistiche

| Tabella | Campi | Note |
| --- | --- | --- |
| `qr_codes` | `code` (10 caratteri casuali, alfabeto senza caratteri ambigui), profilo, schermata, icona-pannello facoltativa, `domain` fissato alla creazione, nome campagna, `active` | `code` mai modificabile né cancellabile. Destinazione solo all'interno dello stesso profilo |
| `events` | profilo, QR facoltativo, icona facoltativa, `action` (`scan`, `view`, `tap_call`, `tap_whatsapp`, `tap_booking`, `open_menu`…), `day` (data, senza ora), `count` | Contatori giornalieri: nessun IP, nessun dato del dispositivo. Scrittura solo dal server |
| `rate_limits` | chiave (azione + impronta temporanea), finestra, conteggio | Pulita periodicamente; l'impronta non è un IP in chiaro |

### Regole RLS essenziali

- Membri di un'organizzazione: leggono e modificano profili, schermate, icone e QR della propria organizzazione; `editor` non gestisce membri né cancella.
- Visitatori: nessun accesso diretto alle tabelle. La schermata pubblica passa da una funzione del database che restituisce solo profili `published` e solo campi pubblici.
- `tile_secrets`, `events`, `rate_limits`: nessuna lettura dal browser.
- Admin: accesso completo, solo con doppio fattore attivo.
- Test con due account (A e B): B non legge bozze di A, non modifica nulla di A, non vede i suoi segreti, non sposta un QR di A sulla propria schermata.

## 5. Piano di T0

Obiettivo: "Un indirizzo di prova è online e i test girano con un comando".

1. **Repository:** cartella del progetto su GitHub, `.gitignore`, `.env.example`, licenza da decidere (predefinito: nessuna, codice privato).
2. **Next.js** (versione stabile corrente, App Router, TypeScript strict), Tailwind, ESLint, Prettier. Script: `dev`, `build`, `lint`, `typecheck`, `test`, `e2e`.
3. **Variabili d'ambiente** lette e controllate in un solo modulo (`src/lib/env.ts`): URL del sito, dominio dei QR, chiavi Supabase. L'app si ferma con un messaggio chiaro se ne manca una.
4. **Supabase in locale** con la CLI (Docker), cartella `supabase/` con una prima migrazione minima: `organizations`, `organization_members`, `user_settings` con RLS, più un test RLS con due account. Lo schema completo di T1–T3 arriva nelle tappe giuste, dopo la tua conferma.
5. **Test:** Vitest con un test d'esempio; Playwright con un telefono di 360 px che apre la pagina iniziale e controlla l'assenza di scorrimento orizzontale.
6. **Integrazione continua** su GitHub: lint, tipi, Vitest e Playwright a ogni push.
7. **Pubblicazione di prova:** progetto Vercel collegato al repository, regione fra1, progetto Supabase gratuito in UE; una pagina "DonkeyTap – ambiente di prova" che mostra la versione e verifica la connessione al database.
8. **CLAUDE.md** aggiornato con i comandi reali.
9. **Chiusura:** test verdi, istruzioni per aprire l'indirizzo di prova dal telefono.

Cosa serve da te per T0: repository GitHub, progetto Supabase (UE) e progetto Vercel. Le chiavi le inserisci tu nelle impostazioni di Vercel e di questo ambiente, mai in chat.

Dipendenze previste per T0–T3, da approvare:

| Libreria | Tappa | Perché |
| --- | --- | --- |
| `@supabase/supabase-js`, `@supabase/ssr` | T0 | Client ufficiali, sessione nei cookie con App Router |
| `supabase` (CLI, solo sviluppo) | T0 | Database locale, migrazioni, tipi generati |
| `zod` | T0 | Validazione della configurazione delle icone e delle variabili d'ambiente |
| `next-intl` | T1 | Lingue dell'interfaccia con App Router |
| `@dnd-kit/core` | T2 | Riordino delle icone col dito, accessibile da tastiera |
| `qrcode` | T3 | QR in PNG e SVG |
| `pdf-lib` + un font con cirillico | T3 | PDF stampabile, anche con testi in russo |
