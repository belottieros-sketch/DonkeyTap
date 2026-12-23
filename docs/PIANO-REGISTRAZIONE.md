# Registrazione libera dal sito — piano (approvato da Eros il 2026-12-23)

Decisioni di Eros del 2026-12-23 (`docs/PIANO-DOMINIO.md`, punto 3, e risposte di oggi):

| Domanda | Scelta |
| --- | --- |
| Pubblicazione | Subito, ma con `noindex` finché l'admin non segna la pagina «verificata» |
| Antispam | Limiti nostri **e** Cloudflare Turnstile |
| Pagine per chi si registra da solo | **1**, l'admin può alzare il limite |
| Percorso | Prima il nome della pagina, poi email e codice, poi contratto |

Codici d'invito, link dei partner e bozze regalo restano come oggi: chi arriva da lì **non** ha il limite di una pagina né il `noindex` automatico.

## Il percorso

1. Home → **Crea la tua pagina** → `/crea`.
2. **Nome della pagina** e tipo (ristorante, casa, Comune, persona, azienda). L'indirizzo si propone da solo dal nome e mostra subito «libero» o «già preso» (`/api/slug`, con limite di richieste).
3. **Email** con la verifica Turnstile (invisibile nella maggior parte dei casi) → codice di 6 cifre.
4. **Contratto** (C3, segnaposto) e nome dell'organizzazione, già proposto uguale al nome della pagina.
5. Nasce l'organizzazione **e** la pagina in bozza dal modello, poi si apre l'editor. Il titolare pubblica quando vuole: la pagina va online subito, con il QR funzionante, ma fuori da Google.

Il nome e l'indirizzo scelti passano tra i passaggi in un cookie tecnico di 30 minuti: l'indirizzo **non** si prenota. Se nel frattempo qualcuno lo prende, al passo 5 si propone una variante (`nome-2`).

## Schema del database (una migrazione, `…_open_signup.sql`)

| Modifica | Dettaglio |
| --- | --- |
| `organizations.signup_source` | `invite`, `partner`, `gift`, `open`; quelle esistenti diventano `invite` |
| `organizations.profile_limit` | intero o vuoto (vuoto = nessun limite); `open` parte da 1. Lo cambia solo l'admin |
| `platform_settings` (nuova) | una riga per valore, modificabile dall'admin: `open_signup` (acceso/spento), `open_profile_limit` (1), `open_signups_per_network_day` (5). Lettura solo per le funzioni del database, RLS attiva |
| `signup_attempts` (nuova) | codice di rete = sha256(indirizzo, giorno, sale), mai l'indirizzo, come `pin_attempts`; righe cancellate dopo 2 giorni da `run_retention()` |
| `start_organization(...)` | invito vuoto ammesso solo se `open_signup` è acceso e la rete non ha superato il limite: crea l'organizzazione `open` con `profile_limit` 1. Un account può avere **una sola** organizzazione `open` |
| `create_profile(...)` | rifiuta oltre `profile_limit` (errore chiaro: «scrivici per aggiungere altre pagine») |
| `screen_payload` | `noindex` vero anche quando l'organizzazione è `open` e il profilo non è `verified` |
| `slug_check(slug)` | per i visitatori anonimi: dice solo libero / non valido / preso; le parole riservate (`app`, `admin`, `api`, `crea`, `accedi`, `entra`, `rubrica`, `account`, `privacy`, `cookie`, `contratto`, `q`, `p`, …) risultano prese, così valgono già per i futuri indirizzi `donkeytap.com/{nome}` |

Ogni tabella nuova ha la RLS fin dal primo giorno; i test `db` con due account coprono: limite di una pagina, una sola organizzazione `open`, limite per rete, `profile_limit` modificabile solo dall'admin, `noindex` finché non è verificata.

## Turnstile (Cloudflare)

- **Nessuna dipendenza npm**: lo script si carica da `challenges.cloudflare.com` solo nella pagina d'iscrizione, e il server verifica il gettone con una chiamata a `siteverify`.
- Due variabili nuove: `NEXT_PUBLIC_TURNSTILE_SITE_KEY` (pubblica) e `TURNSTILE_SECRET_KEY` (segreta, **solo** nelle variabili di Vercel, mai in chat né nel repository). In `.env.example` restano vuote; in locale, nei test e nel sito di prova si usano le chiavi di prova pubbliche di Cloudflare, che passano sempre.
- Vale solo per chi si registra **senza** invito; l'accesso di chi ha già un account non cambia.
- Va aggiunta alla pagina `/cookie` (Turnstile non usa cookie di profilazione, ma è un servizio terzo): testo segnaposto per il professionista.

## Admin

- **Pagine**: filtro «registrate da sole, da verificare»; il pulsante «verificata» toglie il `noindex`.
- **Organizzazione**: campo «pagine consentite» (`profile_limit`).
- **Impostazioni**: interruttore della registrazione libera (per chiuderla subito in caso di spam) e i due limiti.

## Testi e lingue

Tutti i testi nuovi nelle 5 lingue (`create.*`, `auth.*`), con il controllo a 360 px in russo.

## Test

- Vitest: proposta dell'indirizzo dal nome, parole riservate, verifica Turnstile (finta), permessi `db` elencati sopra.
- Playwright (360 px e 1280 px): dalla home al nome, email, codice da Mailpit, contratto, editor con la pagina già creata; seconda pagina rifiutata; pagina pubblicata con `noindex`.

## Cosa serve da Eros

1. Ok a questo piano e allo schema.
2. Più avanti, per la produzione: un account Cloudflare (gratuito) e un widget Turnstile per `donkeytap.com`; ti preparo il prompt per Claude in Chrome. La chiave segreta la incolli tu su Vercel.

## Stato

- Fatto sul ramo di lavoro: migrazioni `…_open_signup.sql` e `…_open_signup_cookie_text.sql`, percorso `/crea` → `/crea/email` → benvenuto, admin (Impostazioni, filtro «da verificare», pagine consentite), testi in 5 lingue, test `db` (`tests/db/open-signup.rls.test.ts`), unit e Playwright (`tests/e2e/open-signup.spec.ts`).
- Prima della produzione: account Cloudflare e widget Turnstile per `donkeytap.com`, poi le due variabili su Vercel (solo Production). Senza, su donkeytap.com `/crea` resta come prima.

## Rischi e note

- Il limite per rete usa l'indirizzo che il nostro server passa al database: chi chiama direttamente le API di Supabase può falsarlo. Restano il limite orario complessivo, l'email da confermare, una sola organizzazione libera per account e l'interruttore dell'admin. Più avanti si può attivare Turnstile anche dentro Supabase Auth.

- Il limite per rete conta chi si iscrive dalla stessa rete (un albergo, un ufficio): 5 al giorno è prudente ma non blocca un'agenzia; l'admin può alzarlo.
- La registrazione libera conta tra i «primi 1.000 clienti» gratis per sempre? Oggi la regola parla di ristoranti e case di Tenerife Sud: **decisione aperta**, non cambia il codice di questa tappa.
