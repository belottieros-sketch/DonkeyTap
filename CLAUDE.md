# DonkeyTap — istruzioni per Claude Code

Leggi questo file all'inizio di ogni sessione. La specifica completa è in `docs/SPEC.md`: è la fonte di verità. Se questo file e la specifica non coincidono, fermati e chiedi a Eros.

## Il prodotto in breve

DonkeyTap (logo: **DONKEY LAB** sopra, **Digital Tap** sotto) è una web app.

**Regola fissa sul logo (decisione di Eros del 2026-12-25):** nella scritta DONKEY la E è girata al contrario («DONK∃Y») ed è voluta. Non va mai raddrizzata, ridisegnata, sostituita con un testo o «corretta» in nessun file, sito, QR, PDF, icona o immagine generata. Si usano solo i file originali di Eros (`assets/brand-originals/`, `public/brand/donkeytap*.svg`). Se un controllo o un'altra persona la segnala come errore, la risposta è: è il marchio. Chi inquadra un QR "apre il telefono" di un locale, di una casa vacanza, di un Comune o di una persona: una schermata a icone scelte dal titolare, nel browser, senza installare nulla.

Si parte dai ristoranti e dalle case vacanza di Tenerife Sud. Il prodotto deve però poter crescere verso altri mercati e paesi, a cominciare dalla Svizzera, senza riscrivere il codice.

## Principi vincolanti

Se una scelta tecnica li contraddice, fermati e chiedi.

1. **Servizio, non carta.** Niente vendita di carte NFC. Il titolare deve vedere nei numeri cosa gli porta il servizio.
2. **Nessun download obbligatorio.** Il visitatore usa tutto dal browser. L'account serve solo a chi vuole salvare i contatti.
3. **Decide il titolare** quali icone e informazioni mostrare.
4. **Il QR non cambia e non si spegne**, nemmeno nel piano gratuito. Si modifica la destinazione, mai il codice stampato.
5. **Attivazione semplice:** un titolare pubblica la sua pagina dal telefono in meno di 10 minuti.
6. **Un solo sistema** per tutti i tipi di profilo, con moduli attivabili.

## Stack

| Parte | Scelta |
| --- | --- |
| Web e API | Next.js (App Router) con TypeScript in modalità strict, versione stabile corrente |
| Stile | Tailwind CSS; i temi dei profili passano da variabili CSS |
| Database, accessi, file | Supabase: PostgreSQL, Auth, Storage, Row Level Security; progetto in regione UE |
| Hosting | Vercel |
| Test | Vitest per la logica, Playwright per i percorsi su un telefono largo 360 px |
| Pagamenti (Fase 2, non ora) | Stripe Billing con webhook |

Non aggiungere librerie pesanti senza motivarlo. Prima di introdurre una dipendenza nuova, chiedi.

## Comandi

Servono Node 22.12 o successivo (`.nvmrc` indica 24, come Vercel) e Docker per il database locale.

```
npm install          # dipendenze
npm run db:start     # Supabase locale con le migrazioni (Docker); db:stop per fermarlo
npm run env:local    # scrive .env.local con le chiavi del Supabase LOCALE
npm run dev          # avvio in locale su http://localhost:3000
npm run lint         # controllo del codice
npm run typecheck    # controllo dei tipi (genera prima i tipi delle rotte)
npm test             # Vitest: logica (unit) e permessi RLS con due account (db)
npm run e2e          # Playwright su telefono 360 px e su PC 1280 px (compila e avvia l'app sulla porta 3100)
npm run check        # tutto quanto sopra in sequenza
npm run db:reset     # ricrea il database locale dalle migrazioni
npm run brand:icons  # rigenera i loghi dei servizi in public/brand/
npm run app:icons    # rigenera le icone della web app in public/icons/
```

- Migrazioni in `supabase/migrations/`, una per modifica, mai riscritte dopo il push.
- I test `db` leggono URL e chiavi dalla CLI di Supabase: nessuna chiave nei file.
- `E2E_BASE_URL=https://… npm run e2e` prova un'anteprima pubblicata invece del server locale.
- GitHub Actions (`.github/workflows/ci.yml`) esegue lint, tipi, Vitest e Playwright a ogni push.

## Note su Next.js 16.5

- `cacheComponents` è attivo: i dati dinamici vanno dentro `<Suspense>` o dopo `connection()`.
- Prima di usare un'API di Next.js, leggi la guida in `node_modules/next/dist/docs/` (vedi `AGENTS.md`): molte cose sono cambiate rispetto alle versioni precedenti.
- Le variabili d'ambiente si leggono solo da `src/lib/env.ts`; `next.config.ts` ferma avvio e build se ne manca una.

## Regole per restare scalabili

- **Dati, non codice:** tipi di profilo, categorie, modelli, piani, prezzi, percentuali e plugin stanno nel database e si modificano dall'admin.
- **Moduli attivabili:** ogni funzione a pagamento si accende per profilo tramite `entitlements`.
- **Organizzazioni:** ogni profilo appartiene a un'organizzazione, anche se oggi ogni organizzazione ha un solo titolare.
- **Niente valori legati a Tenerife nel codice.** Paese, fuso orario, valuta e imposte si impostano per organizzazione. Valori predefiniti: Spagna, `Atlantic/Canary`, EUR.
- **Lingue:** `es`, `en`, `it`, `de`, `ru` fin dall'inizio.
  - I testi dell'interfaccia stanno in file di traduzione, i contenuti dei profili sono salvati per lingua.
  - Ogni profilo ha una lingua predefinita, usata quando manca una traduzione.
  - Il russo usa l'alfabeto cirillico: controlla font e impaginazione.
- **Nessuna funzione per un solo cliente** se non può servire anche agli altri della stessa categoria.

## Dati delle prime tappe

Prima di scrivere le migrazioni, proponi lo schema completo e aspetta la conferma. Questo è il minimo per T0–T3:

| Tabella | Campi essenziali |
| --- | --- |
| `organizations` | nome, paese, fuso orario, valuta |
| `organization_members` | organizzazione, utente, ruolo (`owner`, `editor`) |
| `profiles` | organizzazione, tipo, categoria, slug unico, stato (`draft`, `published`, `suspended`), tema, lingua predefinita, verificato, fondatore |
| `screens` | profilo (una sola schermata per profilo, C2), nome, avviso, PIN cifrato facoltativo |
| `tiles` | schermata, tipo, etichette per lingua, icona, configurazione JSON validata, ordine, visibile |
| `qr_codes` | codice casuale permanente, schermata o pannello di destinazione, nome campagna, attivo |
| `events` | solo statistiche: profilo, QR, tipo di azione, data; nessun dato identificativo, nessun IP |

Ogni tabella con dati dei clienti ha regole RLS fin dal primo giorno.

Tipi di icona: link esterno, contatto (telefono, WhatsApp, email, mappa), contenuto interno (pannello), file, Wi-Fi, modulo. I link ammessi sono solo `https`, `tel`, `mailto` e i protocolli equivalenti per WhatsApp e mappe.

## Indirizzi

| Indirizzo | Uso |
| --- | --- |
| `donkeytap.com/q/{code}` | Indirizzo stampato nei QR: registra la scansione e apre la destinazione |
| `donkeytap.ch/q/{code}` | Lo stesso, per i clienti svizzeri |
| `{slug}.donkeytap.com` | Schermata pubblica del profilo |
| `donkeytap.com/{slug}` | Schermata pubblica (indirizzo principale dalla fase A del sito, `docs/PIANO-SITO.md`) |
| `donkeytap.com/`, `/prices`, `/restaurants`, `/holiday-rentals`, `/qr-code-generator`, `/faq`, `/contact`, `/legal-notice`, `/free-licence`, `/hotels`, `/town-halls`, `/businesses`, `/professionals`, `/custom-software` | Sito in inglese; le altre lingue sotto `/es`, `/it`, `/de`, `/ru` con indirizzi tradotti (`src/lib/site/routes.ts`, fase 4 di `docs/PIANO-SITO.md`, stile in `src/app/site.css`). I vecchi `/prezzi`, `/ristoranti`… portano a `/it/…` |
| `/p/{slug}` | Vecchio indirizzo: il `proxy` lo porta a `/{slug}` (308); resta valido nei link salvati |
| `app.donkeytap.com` | Editor, admin, area partner |

- Il dominio dipende da una variabile d'ambiente, non va scritto nel codice.
- I codici QR sono casuali, brevi e non indovinabili; non derivano dallo slug.
- Se un profilo cambia slug, i QR continuano a funzionare.
- Un indirizzo usato una volta non si riassegna mai, nemmeno dopo l'eliminazione della pagina (`slug_history`, migrazione `…_short_addresses.sql`); il vecchio porta al nuovo solo se la pagina è pubblicata. Una nuova pagina del sito va aggiunta prima a `reserved_slugs` (migrazione), a `src/lib/site/routes.ts` (in 5 lingue) e a `public/sw.js`; `SITE_SEGMENTS` la prende da `routes.ts`.

## La schermata pubblica

- **Struttura (stile Vetro, T1.5, `docs/PIANO-GRAFICA.md`):**
  - foto di sfondo a tutto schermo dalla raccolta DonkeyTap (gratis); sfondo personalizzato come modulo a pagamento;
  - griglia 4×6 da sfogliare di lato, con i puntini; la prima pagina ha in alto il riquadro del profilo (logo, nome, una riga di descrizione, stato aperto/chiuso) e l'avviso facoltativo, e sotto comunque 6 righe piene (24 icone, decisione di Eros del 2026-12-24: una prima pagina mezza vuota non invita a sfogliare); se 6 righe non ci stanno sullo schermo, 5 (mai meno di 3): la schermata non scorre in verticale e il marchio resta sempre fisso sopra la barra (righe calcolate nel browser da `PageScroller`, cornici con `data-phone-frame`);
  - nome sotto ogni icona; loghi dei servizi come le icone ufficiali delle app, icone nostre piatte a colori;
  - barra fissa in vetro con al massimo 4 azioni (Chiama, WhatsApp, Salva, Condividi).
- **Stile:** ispirato alla schermata di uno smartphone ma originale. Niente icone, font, cornici o marchi Apple. I loghi di terzi vanno usati secondo le loro linee guida.
- **Prestazioni:**
  - progettare prima per uno schermo largo 360 px; su computer la schermata resta centrata a larghezza telefono;
  - utilizzabile entro 2 secondi su rete 4G;
  - immagini ridimensionate in automatico.
- **Accessibilità:**
  - aree toccabili di almeno 44 px;
  - testi alternativi e riferimento WCAG 2.2 AA;
  - animazioni disattivate se l'utente chiede meno movimento;
  - temi chiaro e scuro; i colori del titolare si correggono in automatico se il testo diventa illeggibile.
- **Stati da gestire:** caricamento, profilo vuoto, sospeso, non trovato, connessione assente.

## Più sedi e case vacanza (decisioni di Eros del 2026-12-18)

- **Un profilo per sede** (casa, ristorante), con dati, Wi-Fi e statistiche propri, sotto la stessa organizzazione.
- **Vetrina (G1):** profilo facoltativo del titolare con un'icona per ogni sua sede; ha il **QR generico**, uguale in tutte le sue case.
- **QR Wi-Fi per casa:** passa sempre da DonkeyTap e apre la schermata di quella casa sul pannello Wi-Fi, con la guida a un tocco. Nessun QR "Prenota": l'ospite prenota più tardi dalla rubrica.
- **Una sola schermata per casa (C2):** niente più Piattaforme e Ospiti diretti. Tolte in T2 (migrazione `…_t2_one_screen_per_profile.sql`): ogni profilo ha una sola schermata, lo garantisce il database.
- **"Prenota" lo decide il proprietario (C3)**, senza blocchi né avvisi nell'editor: la responsabilità verso Airbnb e Booking è scritta una volta sola nel contratto che ogni titolare firma alla registrazione, anche gratuita, e che copre tutte le funzioni presenti e future (testo legale da professionista, segnaposto). L'etichetta è "Prenota", non "Prenota di nuovo".
- **Salva:** senza account scarica solo il contatto nel telefono. Con l'account (web app sulla schermata Home, registrazione dal browser) salva tutto nella rubrica: anticipata in Fase 1 (U1). I dati dell'ospite non vanno mai al proprietario.
- I codici Wi-Fi e d'accesso non entrano mai nel file contatto e non vengono indicizzati.

## Sicurezza e privacy

- Le chiavi stanno solo nelle variabili d'ambiente, mai nel repository né nel browser. Nel repository c'è solo `.env.example`.
- Limite di richieste su accesso, PIN, moduli e caricamenti; controllo di tipo e peso dei file caricati.
- Le statistiche sono aggregate e senza cookie di profilazione, anche quelle del sito (fase 5). Il conteggio (`events`, R5) parte con il T3, la dashboard arriva con il T6. Unica eccezione ai cookie: i pixel di terzi (L7, modulo Pro) sulla pagina del titolare che li attiva, dopo il consenso del visitatore.
- Account cancellabile ed esportabile dall'interno del prodotto.
- Conservazione: 24 mesi per le statistiche, 90 giorni per i moduli chiusi.
- I testi legali li scrive un professionista: tu prepara solo le pagine con segnaposto evidenti.

## Come lavorare

1. Lavora **una tappa alla volta**, nell'ordine di `docs/SPEC.md`. All'inizio di ogni tappa proponi un piano breve e aspetta l'ok.
2. Le voci marcate "proposta" e le "Decisioni aperte" della specifica vanno confermate prima di implementarle.
3. Ogni tappa si chiude con:
   - test automatici verdi, compreso il test dei permessi con due account;
   - lint e controllo dei tipi senza errori;
   - istruzioni per provarla dal telefono.
4. Fai commit piccoli e con messaggi chiari. Non pubblicare in produzione e non usare chiavi di produzione senza consenso esplicito.
5. Cita i codici dei requisiti (R1, C3, K2…) nei commit e nei test.
6. Quando cambi struttura, comandi o una regola, aggiorna questo file.
7. Se trovi una contraddizione o un rischio nella specifica, segnalalo invece di scegliere in silenzio.

## Tappe della Fase 1

| Tappa | Contenuto | Fatta quando |
| --- | --- | --- |
| T0 | Progetto, ambiente, database, test, pubblicazione di prova | Un indirizzo di prova è online e i test girano con un comando |
| T1 | Schermata pubblica con dati di esempio, temi, 5 modelli (ristorante, casa, Comune, persona, azienda) | A 360 px nessuno scorrimento orizzontale, anche con testi in russo |
| T2 | Accesso, organizzazioni, profili, editor dal telefono, permessi | Un secondo account non legge bozze né modifica dati del primo |
| T3 | QR permanente e download (PNG, SVG, PDF stampabile) | Cambiata la destinazione, il QR già stampato apre quella nuova |
| T4 | Menù con allergeni (R1–R4) e 5 lingue | Un locale reale carica il menù e lo consulta in due lingue |
| T5 | Guida casa (C1–C4), vetrina (G1), QR Wi-Fi e Salva contatto (vCard) | Il QR Wi-Fi apre la casa giusta sul pannello Wi-Fi; il file contatto non contiene codici |
| T5.5 | Account utente, rubrica (U1) e web app installabile *(posizione proposta)* | Un ospite si registra dal browser, salva la vetrina e la ritrova dalla schermata Home |
| T6 | Statistiche (R5), bozze regalo con codice di riscatto, codici referral, admin, privacy | Una bozza viene riscattata col codice di un agente e l'attribuzione resta registrata |
| T7 | Passaggio da Linktree (L1–L5 e L12; L6 e L7 dopo; `docs/PIANO-T7.md`) | Una pagina d'esempio DonkeyTap usa tutte le funzioni nuove e funziona dal telefono |

**T0 chiusa il 2026-12-18.** **T1 chiusa il 2026-12-18** (piano in `docs/PIANO-T1.md`; online, 52 test Playwright verdi sull'indirizzo pubblico, provata da Eros dal telefono). **T1.5 (grafica, stile Vetro) chiusa il 2026-12-18** (decisioni in `docs/PIANO-GRAFICA.md`; in `main` con 10 migrazioni `…_t15_*`/`…_g1_*`, 86 test Vitest e 67 Playwright verdi, provata da Eros dal telefono insieme alla demo Borza). **T2 (accesso ed editor) chiusa il 2026-12-21** (piano e prova dal telefono in `docs/PIANO-T2.md`; 8 migrazioni `…_t2_*`, provata da Eros dal telefono e dal computer). **Editor largo e schermata da PC chiusi il 2026-12-21** (`docs/PIANO-WEB.md`; 119 test Vitest e 71 Playwright verdi, compreso il progetto `pc-1280`). **T3 (QR) chiusa il 2026-12-21** (provata da Eros dal telefono: cambiata la destinazione, lo stesso QR apre quella nuova). **T5 (casa, guida, codici col PIN, QR Wi-Fi, vetrina) chiusa il 2026-12-21** (`docs/PIANO-T5.md`; provata da Eros dal telefono su una casa di prova). **T5.5 (rubrica dell'ospite e web app) chiusa il 2026-12-22** (`docs/PIANO-T5.5.md`; provata da Eros dal telefono: accesso, Salva, lingua, rubrica e schede senza rete; email ora da `accesso@donkeytap.com`, Google e Apple ancora da impostare online). **T6 (statistiche, partner, bozze regalo, admin, privacy) chiusa il 2026-12-23** (`docs/PIANO-T6.md`; provata da Eros dal telefono: bozza regalo riscattata da un secondo account, attribuzione «bozza regalo» registrata all'agente), con la Modalità titolare (T6.1, `docs/PIANO-T6.1.md`). **T7 (passaggio da Linktree: L1–L5 e L12) chiusa il 2026-12-25** (`docs/PIANO-T7.md`; in `main`, provata da Eros dal telefono, compreso il link Linktree in «Nuova pagina»; L6 e L7 restano da fare; l'icona Modulo è fatta dopo, `docs/PIANO-MODULO.md`). **T4 (menù con allergeni) chiusa il 2026-12-31** (`docs/PIANO-T4.md`; prova con un locale reale fatta da Eros). Con il T4 tutte le tappe della Fase 1 sono chiuse; prima di aprire ai clienti restano testi legali, DPA dei fornitori e pulizia della produzione.

### Produzione (dal 2026-12-23, `docs/PIANO-DOMINIO.md`)

| Cosa | Dove |
| --- | --- |
| Indirizzo dei clienti | https://donkeytap.com (`www` reindirizza qui); Vercel Production dal ramo `main` |
| Supabase | progetto `donkeytap` (ref `wnsifmdbxlnvxqasszxr`), Central EU (Frankfurt), piano Free (Pro prima di stampare QR per i clienti); vuoto: niente seed né demo |
| Migrazioni | `.github/workflows/db-deploy-prod.yml` dopo la CI verde di `main`: solo `supabase db push`, mai seed o demo. Segreti `SUPABASE_PROD_PROJECT_REF`, `SUPABASE_PROD_DB_PASSWORD` |
| Sito di prova | https://prova.donkeytap.com: ramo `prova` (Vercel Preview, dietro accesso Vercel), allineato a `main` da `.github/workflows/sync-prova.yml`; database `donkeytap-prova` con esempi e demo |
| Variabili su Vercel | separate per ambiente: Production → Supabase `donkeytap`, `NEXT_PUBLIC_SITE_URL` e `QR_BASE_URL` = `https://donkeytap.com`; Preview → Supabase `donkeytap-prova` e `https://prova.donkeytap.com` (`isFinalQrBase` è falso per `prova.`: i QR portano "PROVA") |
| Auth | come prova: codice di 6 cifre, SMTP Resend (`accesso@donkeytap.com`), TOTP, Site URL `https://donkeytap.com` |
| DNS | Aruba: `A @` 216.198.79.1, `CNAME www` e `prova` verso Vercel; posta e record Resend invariati |

- Admin in produzione: stessa riga SQL dell'admin, nell'editor SQL del progetto `donkeytap`.
- Caselle email (dal 2026-12-28): `info@donkeytap.com` (indirizzo pubblico del sito) e `accesso@donkeytap.com` (mittente dei codici e degli avvisi, riceve le risposte) sono caselle su Aruba (IMAP `imaps.aruba.it:993`, SMTP `smtps.aruba.it:465`, SSL/TLS), lette da Eros in Outlook. Resend usa solo il sottodominio `send` per inviare: le due cose non si toccano.
- "Porta in main" = pubblica per i clienti veri: sempre con l'ok esplicito di Eros.

### Ambiente di prova (T0)

| Cosa | Dove |
| --- | --- |
| Indirizzo pubblico | https://donkeytap.vercel.app (`/api/health` per il monitoraggio) |
| Vercel | team DonkeyLab, progetto `donkeytap`, piano Hobby, pubblica il ramo `main`; Vercel Authentication attiva sulle anteprime |
| Supabase | organizzazione DonkeyLab, progetto `donkeytap-prova`, Central EU (Frankfurt), piano Free |
| Variabili su Vercel | le 4 obbligatorie di `.env.example`, tipo Config, per Production e Preview; `AUTH_PROVIDERS` facoltativa (T5.5) |

- Migrazioni e dati di esempio arrivano sul Supabase di prova con `.github/workflows/db-deploy.yml`: parte quando la CI di `main` è verde ed esegue `supabase db push`, poi ricarica sempre `supabase/seed.sql` con `psql` (la CLI non riesegue un seed modificato; il seed cancella e ricrea solo l'organizzazione degli esempi) (si avvia anche a mano da Actions → Migrazioni Supabase → Run workflow). I server di GitHub non hanno IPv6, quindi si passa dal pooler di sessione IPv4 (`aws-0-eu-central-1.pooler.supabase.com:5432`) con utente `postgres.{ref}` e la password del database. Segreti: `SUPABASE_DB_PASSWORD`, `SUPABASE_PROJECT_REF` e `SUPABASE_ACCESS_TOKEN` (oggi non usato dai comandi). La migrazione di T0, eseguita a mano, viene registrata come applicata. Il token `GitHub DonkeyTap` vale solo per il progetto `donkeytap-prova` (Database in scrittura; Database config e Project settings in lettura) e **scade il 2027-12-17**: prima di allora va creato un token nuovo con gli stessi permessi e sostituito su GitHub.
- `NEXT_PUBLIC_SITE_URL` e `QR_BASE_URL` puntano dal 2026-12-21 a `https://donkeytap.vercel.app` (Production e Preview); quando il dominio definitivo è collegato vanno cambiate di nuovo, seguite da una nuova pubblicazione (le variabili valgono solo dal deploy successivo).
- Prova sull'indirizzo pubblicato: `E2E_BASE_URL=https://donkeytap.vercel.app npm run e2e` (oggi `donkeytap.vercel.app` è la produzione: i test e2e vanno puntati solo sul Supabase di prova).

### Registrazione libera (`docs/PIANO-REGISTRAZIONE.md`, in sviluppo sul ramo di lavoro)

| Cosa | Dove |
| --- | --- |
| Percorso | `/crea` (tipo, nome, indirizzo con `slug_check` anonimo) → cookie `dt_signup` di 30 minuti (`src/lib/signup.ts`) → `/crea/email` (email con Turnstile, poi codice) → `/app/benvenuto` (contratto, di nuovo con Turnstile: chi era già entrato salta l'email; chi ha già un'organizzazione va a `/app/nuova`) → `start_organization(p_open, p_client)` e `create_profile` → editor. Con il link di un partner `/crea` resta com'era |
| Database | migrazione `…_open_signup.sql`: `organizations.signup_source` (`invite`, `partner`, `gift`, `open`) e `profile_limit` (null = nessun limite, `open` parte da 1, lo cambia solo l'admin); `platform_settings` (interruttore e limiti); `open_signups` (hash giornaliero della rete, 2 giorni); `reserved_slugs`; trigger `guard_profile_insert` (limite e indirizzi riservati); `noindex` per le pagine `open` non verificate |
| Turnstile | `NEXT_PUBLIC_TURNSTILE_SITE_KEY` e `TURNSTILE_SECRET_KEY`, facoltative: fuori dalla produzione valgono le chiavi di prova di Cloudflare; in produzione senza chiavi la registrazione libera resta chiusa. Dal 2026-12-24 in Vercel Production ci sono le chiavi vere (widget «DonkeyTap» su Cloudflare, hostname `donkeytap.com`, modalità Managed); Preview usa le chiavi di prova. Componente `src/components/turnstile.tsx`, verifica in `sendCode` (`src/app/accedi/actions.ts`) |
| Admin | `/app/admin/impostazioni` (interruttore e limiti), in Pagine il filtro «da verificare» e le pagine consentite per organizzazione |
| Limite raggiunto | `/app/nuova` mostra «Hai già la tua pagina» (piano Pro in arrivo, Scrivici) invece del modulo: `public.profile_room(org)`; l'email del pulsante è `contact_email` in Impostazioni (vuota: niente pulsante; in produzione `info@donkeytap.com` dal 2026-12-28). Decisione di Eros del 2026-12-24 |

- Errori del database: `DT001` registrazione chiusa, `DT002` seconda organizzazione `open`, `DT003` limite di pagine, `P0429` troppi tentativi.
- Il limite per rete si basa sull'indirizzo che il server passa al database: chi chiama direttamente le API può falsarlo. Il freno vero sono il limite orario complessivo, l'email da confermare e l'interruttore.

### Licenze gratuite (decisioni di Eros del 2026-12-24)

| Cosa | Dove |
| --- | --- |
| Finestra | `LicencePopup` (`src/components/site/licence-popup.tsx`) in `SiteShell`: una volta per visita (`sessionStorage` `dt_licence_seen`), mai sulla pagina del modulo, mai senza numeri veri. I test del sito la saltano con `skipLicencePopup` (`tests/e2e/site-helpers.ts`) |
| Contatore | `get_free_licences()` → totale (`platform_settings.free_licences_total`, Admin → Licenze) e pagine con `founder`; cache `licences` (`src/lib/site/public-licences.ts`) |
| Modulo | pagina del sito `licence` (`/free-licence`, `/it/licenza-gratuita`…), `LicenceForm` con Turnstile → `submitLicence` (`src/app/licence-actions.ts`) → `submit_license_request` (3 al giorno per rete, 20 all'ora in tutto); controlli in `src/lib/site/licence.ts`, uguali al database |
| Admin | `/app/admin/licenze`: elenco, Approva (pagine consentite) → codice d'invito fondatore di 60 giorni da mandare al cliente; Rifiuta. `invite_codes.founder` e `profile_limit`: le pagine create con quel codice sono `founder` (trigger `profiles_mark_founder`) |
| Avviso email | `RESEND_API_KEY` e `LICENCE_NOTIFY_TO` solo nelle variabili di Vercel (`src/lib/licence-mail.ts`); senza, le richieste restano solo in Admin. Dal 2026-12-28 `LICENCE_NOTIFY_TO` = `info@donkeytap.com` in Production (tipo Config), provato da Eros col modulo Scrivici |
| Conservazione | richieste chiuse cancellate dopo 90 giorni da `run_retention()` (migrazione `…_free_licences.sql`) |

### Statistiche del sito e contatti (fase 5 del sito, decisioni di Eros del 2026-12-25)

| Cosa | Dove |
| --- | --- |
| Visite | `SiteVisit` in `SiteShell` (`src/components/site/origin.tsx`) → `POST /api/v` (robot esclusi) → `record_site_visit`; tabella `site_visits`, contatori giornalieri per pagina, lingua, provenienza e campagna. Niente cookie, niente banner |
| Provenienza | `src/lib/site/origin.ts` (`classifyOrigin`): `?src=`, `utm_source`/`utm_campaign`, pagina di provenienza, `gclid`/`fbclid`. Calcolata all'arrivo e tenuta solo in memoria (navigando senza ricaricare resta); il campo del nome la porta a `/crea` con `src`/`cmp`, `/crea` la mette nel cookie tecnico `dt_signup`. Stesse regole nel database (`site_source`, `site_campaign`) |
| Risultati | `site_conversions`: `signup` (`set_organization_origin` dal benvenuto, una volta per organizzazione, salva `organizations.came_from/campaign`), `published` (trigger alla prima pubblicazione, `profiles.first_published_at`), `licence` (`submit_license_request`), `contact` |
| Contatti | modulo «Scrivici» nella pagina Contatti (`ContactForm`, `src/app/contact-actions.ts`, controlli in `src/lib/site/contact.ts`) con Turnstile → `submit_contact_message` (3 al giorno per rete, 20 all'ora in tutto); avviso per email con `src/lib/admin-mail.ts`, stesse variabili delle licenze (`RESEND_API_KEY`, `LICENCE_NOTIFY_TO`) |
| Admin | `/app/admin/sito` (visite e risultati per provenienza, pagina, lingua e campagna; `admin_site_stats`) e `/app/admin/messaggi` (Letto, Chiudi) |
| Conservazione | statistiche 24 mesi, messaggi chiusi 90 giorni (`run_retention`, migrazione `…_site_stats.sql`) |

- Un pixel pubblicitario o un'altra statistica con cookie richiede il banner del consenso: da decidere con Eros prima di aggiungerlo.
- Per contare un volantino o un post: link con `?utm_source=qr&utm_campaign=nome` (o `instagram`, `whatsapp`…).

### Passaggio da Linktree (T7, L1–L5, L12, `docs/PIANO-T7.md`, chiusa)

| Cosa | Dove |
| --- | --- |
| Database | migrazione `…_t7_linktree.sql`: tipi `folder` e `embed`; `tiles.parent_id` (un livello, 12 icone), `highlight` (`pulse`, `large`, al massimo 2), `content_warning`, `show_from`/`show_until` (modulo `scheduled_tiles`); `profiles.content_warning`; `tile_pins` con `set_tile_pin`, `profile_tile_pins`, `reveal_tile`; `import_attempts` con `note_import_attempt` |
| Schermata | `src/components/phone-screen/t7-parts.tsx` (`FolderTile`, `ContentGate`, `TileCodeGate`, `EmbedFrame`); posti 2×2 con `layoutPages` (`src/lib/screen/pages.ts`); lettori in `src/lib/tiles/embed.ts`; codice con `POST /api/tile-pin`; `opensPanel` in `src/lib/screen-data.ts` decide quali icone aprono la scheda |
| Editor | opzioni nel modulo dell'icona (`tile-form.tsx`, logica `src/lib/editor/tile-options.ts`, dati `tile-context.ts`); avviso della pagina in Aspetto; `/app/p/{id}/importa` (`src/lib/editor/linktree.ts`, `src/app/app/import-actions.ts`) |
| Esempio | `creator-esempio` nel seed (codice dell'icona riservata: `esempio2027`) |

- Il server legge solo `https://linktr.ee/{nome}`: l'importazione non è un lettore di pagine qualsiasi.
- Il link Linktree si può dare già in `/crea` (passa nel cookie `dt_signup`) e in «Nuova pagina»: dopo la creazione si va a `/app/p/{id}/importa?da=…`, che legge da sola (`afterCreate` in `src/app/app/actions.ts`).

### Icona Modulo (`docs/PIANO-MODULO.md`, decisioni di Eros del 2026-12-25)

| Cosa | Dove |
| --- | --- |
| Database | migrazione `…_tile_forms.sql`: tipo `form`, `is_valid_form_config`, `form_settings` (email di avviso, solo membri), `form_submissions` (risposte copiate con le domande del momento; solo membri), `submit_form` (limiti 3/giorno per rete e pagina, 30/ora per pagina), `owner_panel.requests_new`, conservazione 90 giorni chiuse / 12 mesi tutte |
| Logica | `src/lib/tiles/form.ts` (schema, tipi pronti, controlli uguali al database), `src/lib/editor/form-editor.ts` |
| Schermata e invio | `FormPanel` (`phone-screen.tsx`), `form-view.tsx`, `src/app/form-actions.ts` (consenso, Turnstile, `submit_form`, email con `src/lib/form-mail.ts`) |
| Editor | `/app/p/{id}/modulo/{icona}` (+ `domanda/…`), `/app/p/{id}/richieste` (+ `csv`), azioni in `src/app/app/form-editor-actions.ts` |
| Email | avviso al titolare e copia al visitatore solo con `RESEND_API_KEY` e `FORM_NOTIFY_SECRET` (≥ 32 caratteri, solo su Vercel, da non cambiare): l'email del titolare passa dal visitatore solo cifrata (`src/lib/form-seal.ts`). Accese in Production e Preview dal 2026-12-25, provate da Eros |

- Gratis per tutti; il collegamento a Mailchimp e simili (L10) resta Pro.
- Il testo del consenso va fatto rivedere dal professionista insieme alla privacy.

### Panoramica del proprietario (`docs/PIANO-PANORAMICA.md`, decisioni di Eros del 2026-12-31)

| Cosa | Dove |
| --- | --- |
| Panoramica | `/app/admin` (i codici d'invito sono in `/app/admin/codici`): economia per valuta (fatturato, imposte, incassato, da incassare, costi, margine, abbonamenti al mese), titolari e pagine, ospiti e web app, uso, provenienza; periodo `?periodo=month/30/year/all`; una chiamata `admin_overview` |
| Clienti | `/app/admin/clienti` (filtri, ricerca; `admin_list_customers`) e `/app/admin/clienti/{org}`: persone, pagine, abbonamento segnato a mano (`subscriptions`, finché non c'è Stripe), dati di fatturazione (`billing_profiles`), nuova fattura, statistiche (`/app/statistiche/{org}` si apre anche all'admin) |
| Fatture | `/app/admin/fatture`: dati dell'emittente (`billing_issuer`, si cambiano se la società cambia paese), elenco, Pagata, Annulla con rettificativa (serie + `R`); PDF in 5 lingue da `/app/admin/fatture/{id}/pdf?lang=` (`src/lib/invoice-pdf.ts`). Numeri consecutivi per serie e anno; una fattura emessa non si modifica né si cancella (`DT010`), niente date prima dell'ultima (`DT011`), emittente da compilare (`DT012`); cliente ed emittente copiati nella fattura |
| Costi | `/app/admin/costi` (`costs`: una tantum, al mese, all'anno, divisi per giorno nel periodo) |
| Logica | `src/lib/billing.ts`, azioni `src/app/app/admin/billing-actions.ts`, migrazione `…_owner_dashboard.sql`; ogni modifica nel registro (`audit_log`) |

- Fatture fatte a mano da noi finché la società è alle Canarie; se dal 2027 la società passa in UK o CH (o arriva l'obbligo elettronico, Verifactu), si cambia l'emittente o si passa a un servizio esterno. Serie, imposta e testo in fondo vanno confermati dal gestor.

### Agenti territoriali e provvigioni (`docs/PIANO-TERRITORI.md`, decisioni di Eros del 2026-12-31)

| Cosa | Dove |
| --- | --- |
| Zone | `territories` (paese → regione → provincia; Spagna, Italia, Svizzera caricate, altre dall'admin); `profiles.territory_id` (provincia o regione, mai un paese: `DT021`), scelta in Dati della pagina e «Nuova pagina» (`TerritorySelect`, `src/lib/territories.ts`), corretta dall'admin nella scheda del cliente |
| Agenti | `territory_agents`: un agente per zona nello stesso periodo (`DT022`), con la sua %; Admin → Territori (`/app/admin/territori`, `admin_set_territory_agent`) |
| Calcolo | trigger `invoices_commissions` alla fattura segnata pagata: chi ha portato il cliente (percentuale libera: accordo del cliente `referrals.percent` → del partner `partners.referral_percent` → proposta di `partner_kinds`; durata del tipo) + per ogni provincia delle pagine pubblicate, in proporzione alle pagine, ogni livello (provincia, regione, paese) con un agente; sull'imponibile. Zona senza agente: nessuna riga, resta all'azienda. Fattura non più pagata: da pagare `void`, pagate compensate con una riga negativa |
| Provvigioni | `commissions`; Admin → Provvigioni (`/app/admin/provvigioni`, «Segna pagate» per agente e valuta, CSV); nella Panoramica sottratte dal margine; l'agente vede zone, clienti della zona (nome e piano) e provvigioni in `/app/partner` (`my_territories`, `my_commissions`) |

### Statistiche, partner, bozze regalo, admin e privacy (T6, R5, `docs/PIANO-T6.md`, chiusa)

| Cosa | Dove |
| --- | --- |
| Statistiche (R5) | `/app/p/{id}/statistiche` e `/app/statistiche/{org}` (tutte le sedi), periodo `?giorni=7/30/90`; `get_profile_stats`, `get_organization_stats` (migrazione `…_t6_stats.sql`); lettura in `src/lib/stats.ts`, vista `src/components/editor/stats-view.tsx` (grafico SVG dal server, con tabella equivalente) |
| Partner | `partner_kinds` (percentuali nel database), `partners` (codice di 8 caratteri immutabile), `referrals` (una per organizzazione, la prima vince, niente auto-attribuzione); `/app/partner` (codice, link, clienti). Link `/crea?ref=CODICE`: il `proxy` salva il cookie `dt_ref` per 30 giorni, `start_organization(p_ref)` attribuisce `link`; il codice del partner vale anche come invito (`code`) |
| Bozze regalo | `gift_drafts` (codice salvato come hash, 60 giorni); le preparano agenti e admin (`create_gift_draft`), chi le prepara è `editor` dell'organizzazione; non si pubblicano prima del riscatto (trigger). `/riscatta/{codice}`: anteprima, accesso (il codice regalo vale come invito), contratto, `redeem_gift_draft` → titolare, attribuzione `gift`, gli altri membri escono |
| Admin | `is_platform_admin()` vale solo con sessione `aal2` (TOTP di Supabase Auth, `supabase/config.jsonc`); `requireAdmin` in `src/lib/editor/admin.ts` manda a `/app/admin/sicurezza`. Sezioni: Panoramica (sezione sopra), codici d'invito, pagine (verifica, fondatore, sospensione, moduli), partner e attribuzioni (`/app/admin/partner/csv`), bozze, segnalazioni, registro (`audit_log`) |
| Segnalazioni | «Segnala questa pagina» in fondo al pannello Salva → `/p/{slug}/segnala` → `report_profile` (client = hash giornaliero, 3 al giorno) |
| Privacy (P7) | `retired_qr_codes`: il codice di un QR eliminato non si riassegna mai e `/q/{codice}` risponde 410 «non più attivo»; `run_retention()` ogni notte con `pg_cron` (24 mesi statistiche, 90 giorni segnalazioni chiuse); elimina organizzazione in `/app/organizzazione` (solo titolare, prima i file con `src/lib/editor/files.ts`); `/privacy` e `/cookie` con testi segnaposto in `legal_documents` |

- Admin in locale: dopo `update user_settings set platform_role = 'admin' …`, il primo accesso a `/app/admin` chiede di attivare il doppio fattore (QR da inquadrare con un'app di autenticazione).
- I test e2e calcolano il codice TOTP con `tests/totp.ts` (comune ai test `db`).

### Modalità titolare (T6.1, `docs/PIANO-T6.1.md`)

| Cosa | Dove |
| --- | --- |
| Tasto nella barra | Solo per i membri: `OwnerSlot` (`src/components/phone-screen/owner-slot.tsx`) chiede `/api/owner?s={slug}` se c'è una sessione; al centro della barra (ordine dei posti in `ActionBar`); mai nell'anteprima (`ctx.owner`) |
| Per iniziare | `public.owner_panel(slug)` (null a chi non è membro), voci e link in `src/lib/owner.ts`; QR scaricato: `qr_codes.downloaded_at` con `mark_qr_downloaded` nel download |
| Editor | interruttore `.ed-switch` in Icone; «Le mie pagine» in Rubrica e Account (`worksOnPages` in `src/lib/guest.ts`) |

- Valori non server-only usati dal server (come `CHECK_KEYS`) non vanno esportati da un file `"use client"`: stanno in `src/lib/`.

### Accesso ed editor (T2)

| Cosa | Dove |
| --- | --- |
| Accesso | `/accedi`: codice di 6 cifre via email (Supabase Auth OTP, modello in `supabase/templates/codice-accesso.html`). Si registra chi ha un codice d'invito (`invite_codes`), il link di un collaboratore o, dal sito, con la registrazione libera (sezione sotto) |
| Sessione | `src/lib/supabase/server-client.ts` (cookie, solo chiave pubblica) e `src/proxy.ts` (rinnova la sessione su `/app` e `/accedi`) |
| Prima volta | `/app/benvenuto`: codice d'invito, nome dell'organizzazione e contratto (C3) → `public.start_organization`, che registra il consenso in `consents` con la versione di `legal_documents`. Testo del contratto: segnaposto in `/contratto` |
| Editor | `src/app/app/`: pagine (`/app`), nuova da modello (`/nuova`, `public.create_profile`), profilo (`/p/{id}`: dati e logo, icone, aspetto, anteprima, pubblica), organizzazione e collaboratori (`/organizzazione`), codici d'invito (`/admin`, solo `platform_role = admin`) |
| Azioni | `src/app/app/actions.ts` (Server Actions con il client di sessione: i permessi li fa la RLS); dopo ogni modifica `updateTag("profile:{slug}")` |
| Logica | `src/lib/editor/tiles.ts` (dal modulo all'icona, con gli stessi controlli del database), `src/lib/editor/context.ts` (utente, profilo, lingua dell'editor) |
| Logo | bucket Storage `logos` (pubblico, JPG/PNG/WebP ≤ 2 MB), file in `{profilo}/logo-….webp`, ridotto a 512 px nel telefono; `profiles.logo_path` |
| Anteprima | `/app/p/{id}/anteprima`: `public.get_preview_screen(profilo)`, anche in bozza, solo per i membri |
| Cambia modello | `/app/p/{id}/tipo`, solo il titolare: `public.change_profile_template` cambia tipo e modello, azzera la categoria, aggiunge nascoste le schede complete del modello che mancano; icone, stile, indirizzo e QR restano (`docs/PIANO-TIPO.md`) |
| Collaboratori | ruolo `editor`: modifica le pagine, non le elimina e non gestisce le persone. L'invito è un link da copiare (`organization_invitations`, token salvato come hash, 14 giorni) finché non c'è un servizio email |

- Admin della piattaforma: `update user_settings set platform_role = 'admin' where user_id = (select id from auth.users where email = '…');` dall'editor SQL di Supabase.
- Il Supabase locale manda le email a Mailpit (http://127.0.0.1:54324); i test e2e leggono lì il codice. `db:start` ora avvia anche lo Storage.
- Email vere (dal 2026-12-23): SMTP di Resend impostato nel pannello di Supabase, dominio `donkeytap.com` verificato in regione UE (Irlanda), mittente `accesso@donkeytap.com`, nome «DonkeyTap»; record DNS su Aruba (`resend._domainkey`, `send`, `rsend`, più `_dmarc` con `p=none`). Le chiavi SMTP stanno solo nel pannello di Supabase. Le prime email possono finire nello spam finché il dominio è nuovo.

### Editor largo e schermata da PC (`docs/PIANO-WEB.md`)

| Cosa | Dove |
| --- | --- |
| Anteprima dal vivo | Da 1024 px, nelle pagine di un profilo: modulo a sinistra, telefono a destra (`src/app/app/p/[id]/layout.tsx`). I moduli avvolti da `DraftSourceArea` mandano i campi non salvati a `LivePhone` (`src/components/editor/live/`); `src/lib/editor/draft.ts` calcola la schermata. Sotto 1024 px il telefono non si disegna |
| Schermata isomorfa | `phone-screen.tsx` non usa API solo server: lo stato aperto/chiuso sul server passa da `opening-status.tsx` (`renderOpening`), i dati puri da `src/lib/screen-data.ts` (`public-screen.ts` aggiunge solo la lettura in cache) |
| Pagina pubblica da PC (versione A) | Da 1024 px: sfondo sfocato (`.dt-backdrop`) e riquadro con il QR (`DesktopAside`, libreria `qrcode`, SVG sul server). Il QR porta a `/p/{slug}` dell'indirizzo visitato: non è il QR da stampare (T3) |
| Test | progetto Playwright `pc-1280` (`tests/e2e/desktop.spec.ts`); aiuti dell'editor in `tests/e2e/editor-helpers.ts` |

### QR permanente e conteggi (T3, `docs/PIANO-T3.md`, chiusa)

| Cosa | Dove |
| --- | --- |
| Tabelle | `qr_codes` (codice casuale di 8 caratteri, immutabile; un principale per profilo creato con il profilo e sempre acceso; altri per le campagne) e `events` (contatori giornalieri per tipo, senza dati del visitatore); migrazioni `…_t3_*` |
| `/q/{codice}` | `src/app/q/[code]/route.ts`: `public.scan_qr` conta (non i robot) e reindirizza con 302 senza cache alla schermata o alla scheda scelta; se la scheda è spenta o tolta apre la schermata |
| Tocchi | attributi `data-ev` in `phone-screen.tsx`, `EventBeacon` in `client-parts.tsx` → `POST /api/e` → `public.record_event`; solo sulle pagine `/p/…` |
| Editor | `/app/p/{id}/qr` (elenco, scansioni 30 giorni, destinazione, campagne) e download in `/app/p/{id}/qr/{qr}/{file}` (`qr.png`, `qr.svg`, `a6.pdf`, `a6.svg`, `sticker.pdf`, `sticker.svg`) |
| Logica | `src/lib/qr.ts` (codici, robot, tipi di tocco), `src/lib/qr-card.ts` (QR e cartoncini in mm, comuni a SVG e PDF), `src/lib/qr-fonts.ts` (Inter da `assets/fonts/`, testi in tracciati), `src/lib/qr-pdf.ts` (`pdf-lib`); `sharp` per logo e PNG |

- Finché `QR_BASE_URL` non è il dominio definitivo (`isFinalQrBase`), ogni file porta "PROVA – non stampare" e il nome inizia con `PROVA-`.
- I QR degli esempi e delle demo cambiano a ogni ricarica del seed: non stamparli.

### Menù con allergeni (T4, `docs/PIANO-T4.md`, chiusa il 2026-12-31)

| Cosa | Dove |
| --- | --- |
| Tabelle | `allergens` (14, nomi in 5 lingue), `menus`, `menu_sections`, `menu_items` (migrazione `…_t4_menus.sql`); icona di tipo `menu` con configurazione vuota |
| Foglio | `src/lib/menu/sheet.ts` (lettura pura), modelli `public/modelli/menu-{lingua}.xlsx/.csv` da `npm run menu:templates`; il file si legge nel browser con `read-excel-file/browser`, il server riceve solo il menù già letto e lo ricontrolla (`isValidMenuInput`, `replace_menu`) |
| Editor | `/app/p/{id}/menu/{icona}` (+ `sezione/…`, `piatto/…`), azioni in `src/app/app/menu-actions.ts`; foto in `menu-photos/{profilo}/dish-….webp`, PDF in `menu-files/{profilo}/menu-….pdf` |
| Pubblico | `/p/{slug}/i/{icona}` con `MenuView`; dati da `get_public_menu` (cache `profile:{slug}`), anteprima da `get_preview_menu` |

- I nomi degli allergeni stanno nel database e non si traducono in automatico.
- Stili e menù pronti (2026-12-25, `docs/PIANO-T4.md`): `menus.style` (`elegant`, `icons`, `cards`, `grid`), `menu_categories` (disegni in `src/components/phone-screen/menu-art.tsx`, categoria indovinata dal nome con `guess_menu_category`), `menu_presets` con `apply_menu_preset` (senza prezzi), colonna «Categoria» e foglio «Istruzioni» nel modello. Menù già online: icona `menu` con `config.url` (https), che apre quella pagina e conta come menù.
- Nuove colonne del foglio: aggiungere il titolo in `HEADERS` (5 lingue) e rigenerare i modelli.

### Schede a blocchi (T5, C1, `docs/PIANO-T5.md`, in `main`, provata da Eros il 2026-12-21 su Pontoglio)

| Cosa | Dove |
| --- | --- |
| Dati | `tiles.config.blocks` (fino a 20): `contacts`, `hours` (periodi con date), `weekly`, `list`, `notice`, `text`; schema in `src/lib/tiles/blocks.ts`, stesso controllo in `public.is_valid_panel_blocks` |
| Pubblico | `blocks-view.tsx` dentro `PanelScreen`; le parti legate all'ora passano da `ctx.renderNow` |
| Editor | `/app/p/{id}/scheda/{icona}` (la matita di una scheda in Icone porta qui), un blocco per pagina; logica `src/lib/editor/blocks.ts`, azioni `src/app/app/block-actions.ts` |

- Testo e blocchi di una scheda sono facoltativi; il testo vecchio resta valido.
- `docs/conversioni/*.sql` sono conversioni da eseguire a mano, mai dal CI, e solo con l'ok di Eros.

### Casa: codici, PIN, QR Wi-Fi e guida (T5, C1, C2, C4, G1, `docs/PIANO-T5.md`, chiusa)

| Cosa | Dove |
| --- | --- |
| Blocco Codici | tipo `code` nei blocchi (nome e codice, fino a 10); `CodeBlock` in `blocks-view.tsx`, campi `k{n}_label/_value` nell'editor |
| PIN della casa | `screen_pins` (solo hash bcrypt, nessun client lo legge), `public.set_profile_pin` e `profile_has_pin`; editor `/app/p/{id}/pin` |
| Anteprima | `/app/p/{id}/anteprima/i/{icona}` apre anche una scheda nascosta, con l'avviso (`preview-hidden`) |
| Pagina con il PIN | `screen_payload(profilo, reveal)`: per i visitatori (`get_public_screen`) toglie password Wi-Fi e codici (`hide_codes`) e segna `screen.locked`; l'anteprima dell'editor mostra tutto |
| Sblocco | `src/components/phone-screen/codes.tsx` (`CodesProvider`, `PinGate`, `SecretText`, `SecretCopy`; PIN ricordato in `localStorage`) → `POST /api/pin` → `public.reveal_codes(slug, pin, rete)` |
| Tentativi | `pin_attempts`: codice di rete = sha256(indirizzo, giorno, `pin_salt`), mai l'indirizzo; 5 errori in 15 minuti per rete, 30 all'ora per casa; righe cancellate dopo un'ora |
| QR Wi-Fi (C2) | `qr_codes.is_wifi`: uno per pagina, creato dal trigger con la prima icona Wi-Fi (`sync_wifi_qr`), sempre acceso, apre solo un Wi-Fi; cartoncino con il simbolo del Wi-Fi (`wifiPath` in `src/lib/qr-card.ts`) |
| Vetrina (G1) | nella pagina QR di una casa con vetrina c'è anche il QR generico della vetrina, da scaricare |
| Guida (C1) | modello `rental` con blocchi d'esempio; `create_profile` crea le icone del modello che hanno `config`, nascoste e nella sola lingua scelta (`pick_language`) |

- Le schede con password o codici hanno sempre `noindex` e non entrano mai nel file contatto.

### Ospite: accesso, rubrica e web app (T5.5, U1, W1, W2, `docs/PIANO-T5.5.md`, chiusa)

| Cosa | Dove |
| --- | --- |
| Accesso | `/entra`: codice via email senza invito (`guest=1` nelle azioni di `/accedi`); Google e Apple solo se elencati in `AUTH_PROVIDERS` (facoltativa, oggi vuota), ritorno da `/auth/callback`. Per creare pagine resta obbligatorio il codice d'invito |
| Rubrica | `/rubrica` (`saved_profiles`, `get_address_book`; dati in `src/lib/address-book.ts`); il Salva della schermata porta a `/rubrica?salva={slug}`, che chiede conferma |
| Account | `/account`: dati in JSON (`/account/dati`, `export_my_data`), cancellazione (`delete_my_account`, non per chi è in un'organizzazione), uscita |
| Web app | `src/app/manifest.ts` (apre `/rubrica`); invito a installare in una riga sotto la rubrica: su Android apre l'installazione vera, su iPhone (dove nessun sito può avviarla) i passaggi solo toccando «Come fare», icone in `public/icons/` da `npm run app:icons` (icona "Digital Tap" di Eros, `assets/brand-originals/icona-digital-tap.svg`), `src/components/guest/` (`AppRuntime` nel layout, `InstallPrompt`) |
| Senza rete | `public/sw.js` scritto a mano: rubrica e schermate `/p/…` con le loro schede (prima la rete), file statici; mai editor, accesso, account, API e `/q`. Pagina `/offline`. Dentro l'app si naviga senza ricaricare, quindi `AppRuntime` manda al service worker `dt-warm` con le pagine da tenere (quella aperta e, nella rubrica, le salvate). La memoria `dt-pages` non cambia nome tra le versioni (`VERSION` vale solo per i file statici) |
| Lingua | in fondo a Entra, Rubrica e Account (`src/components/guest/language.tsx`, cookie `dt_lang`): il browser può dichiarare una lingua diversa da quella del telefono |
| Numeri (W4) | `events.kind = save_account` per pagina; installazioni in `app_stats` (`/api/app`) |

- Le pagine dell'ospite usano la lingua del visitatore (`src/lib/guest.ts`), non quella dell'editor.
- `safeNext` in `src/lib/guest.ts` decide dove si può tornare dopo l'accesso: solo `/app…`, `/rubrica`, `/account`.

### Schermata pubblica (T1)

| Cosa | Dove |
| --- | --- |
| Rotte | `src/app/[slug]/` (schermata), `…/i/[tile]/` (pannello), `…/contatto` (file contatto); indirizzi da `src/lib/paths.ts` (`screenPath`, `shortPath`, `SITE_SEGMENTS`, da tenere allineato con `src/app` e `public/sw.js`) |
| Componenti | `src/components/phone-screen/` (`screen-route.tsx` sceglie lingua e stato) |
| Dati | solo tramite `public.get_public_screen(slug)`; lettura in cache per pochi minuti con tag `profile:{slug}` |
| Logica | `src/lib/i18n` (lingua), `src/lib/theme` (temi e contrasto), `src/lib/tiles` (link ammessi), `src/lib/hours.ts` (aperto/chiuso), `src/lib/screen/pages.ts` (pagine 4×6, o meno righe sugli schermi bassi) |
| Testi dell'interfaccia | `messages/{es,en,it,de,ru}.json`, stesse chiavi in tutti i file (lo controlla un test) |
| Configurazione | tipi, categorie, temi, modelli nella migrazione `…_t1_configuration_data.sql` |
| Servizi e sfondi (T1.5) | tabelle `link_services` e `backgrounds` (migrazioni `…_t15_*`); file in `public/brand/` (generati da `scripts/brand-icons.mjs`, originali e fonti in `assets/brand-originals/`) e `public/sfondi/` (da `assets/backgrounds/`) |
| Esempi | `supabase/seed.sql`, dati inventati; `npm run db:reset` li ricarica |
| Demo di clienti reali | `supabase/demo/*.sql` (oggi Borza Holidays: vetrina `/p/borza-holidays` e una pagina per ognuna delle 18 case, es. `/p/borza-casa-del-sol`), dati pubblici con il consenso di Eros; il CI le carica sul Supabase di prova dopo il seed; in locale `psql "postgresql://postgres:postgres@127.0.0.1:54322/postgres" -f supabase/demo/borza.sql` |

- Lingua del visitatore: `?lang=xx`, poi cookie tecnico `dt_lang`, poi browser, poi lingua predefinita del profilo. Sulla schermata non c'è un selettore (decisione di Eros del 2026-12-24): la si cambia in fondo a Rubrica, Account o Entra.
- Lingua dell'editor: cookie `dt_ui` (scelta in Organizzazione), poi lingua del telefono; non segue mai `dt_lang` delle pagine pubbliche (dal 2026-12-21).
- La barra in basso la sceglie il titolare: al massimo 4 azioni tra i contatti segnati (`tiles.in_action_bar`), Salva e Condividi (`profiles.bar_save`, `bar_share`, di partenza accesi); il limite lo controlla il database.
- Condividi (decisione di Eros del 2026-12-25): il tasto della barra apre un pannello con il QR della pagina da far inquadrare (l'NFC tra telefoni non è possibile da un sito) e i link per WhatsApp, Telegram, SMS, email, Copia e Altre app; lo stesso pannello è nella pagina del profilo nell'editor, solo se pubblicata (`src/components/share-links.tsx`, libreria `qrcode` caricata solo all'apertura).
- Salva (anticipo di T5): scheda con "Salva nel telefono" (file contatto da `/p/{slug}/contatto`, `src/lib/vcard.ts`, mai codici Wi-Fi o testi delle schede) e "Salva tutto in DonkeyTap" (rubrica, T5.5).
- Icona Wi-Fi (C4, tipo `wifi`): rete, password e protezione; la scheda ha "Copia la password" e i passaggi. Le schede (`panel`) possono avere fino a 12 pulsanti (https, tel, mailto o `/p/{slug}`; `tel` anche con numeri brevi come 112; dal 2026-12-21, per i Comuni: un pulsante per ufficio). Un'icona `link` può aprire una schermata DonkeyTap (`/p/{slug}`, stessa finestra): così la vetrina apre le pagine delle case.
- Vetrina (G1, primo pezzo): `profiles.showcase_profile_id` (stessa organizzazione); il riquadro della casa mostra "di {vetrina}" e porta lì.
- Icone nostre: elenco e gradienti in `src/components/phone-screen/tile-icon.tsx` (anche `folder` per le cartelle, T7). Un'icona con `tiles.service` mostra il logo del servizio.
- Loghi: solo file ufficiali e marchi con uso consentito. Senza file (o, per Amazon, senza permesso scritto) il servizio ha `icon` null e mostra l'icona generica.
- Moduli a pagamento: catalogo in `modules` (prezzi nel database), moduli accesi per profilo in `entitlements` (li accende solo l'admin; con Stripe, in Fase 2, il webhook). `public.profile_has_module(profilo, chiave)` dice se un modulo vale oggi.
- Sfondi `premium`: con il modulo `custom_background` (o assegnati dall'admin).
- Marchio DonkeyTap nella versione gratuita: fascia sopra la barra che porta a `/crea` e avvio di 0,8 s alla prima apertura della sessione; spariscono con il modulo `no_branding` (`get_public_screen` restituisce `branding`). Loghi in `public/brand/donkeytap*.svg`.
- Il tono dello sfondo (`light`/`dark`) decide il colore dei testi; di notte vetro e piastrelle sono scuri.
- Un profilo non trovato risponde 200 con `noindex` (lo streaming parte prima del controllo): se serve un vero 404, il controllo va nel `proxy`.

## Decisioni già prese

- **Linktree (2026-12-21):** chi arriva da Linktree deve trovare le stesse funzioni (requisiti L1–L12 in `docs/SPEC.md`, tappa T7 dopo il T6); funzioni base gratis, avanzate nel Pro.

- **Domini:** donkeytap.com e donkeytap.ch. Più avanti .it, .es e .uk reindirizzati al .com e mai stampati nei QR.
- **Primi 1.000 clienti** (ristoranti e case di Tenerife Sud): livello base gratis per sempre.
- **Prezzi (2026-12-24, sostituisce quella del 2026-12-18):** 4 piani nella tabella `plans` con i prezzi per valuta in `plan_prices` (migrazione `…_plans.sql`, nessuna conversione: il visitatore sceglie tra le valute presenti), IVA esclusa, modificabili in Admin → Impostazioni (`admin_set_plan`, `admin_set_plan_price`; sul sito `get_public_plans`, cache `plans`). Free (1 pagina); Pro 10 €/mese pagando l'anno, 12 € mese per mese (1 pagina, personalizzazione); Business 12 €/15 € (3 pagine); Enterprise da 4 pagine, senza limite, prezzo su richiesta e profilo preparato da noi come servizio professionale. Pro e Business si attivano scrivendoci (niente pagamenti fino alla Fase 2): l'admin cambia `profile_limit` e accende i moduli. I prezzi in `modules.monthly_price_cents` restano segnaposto e non si mostrano.
- **Segnalatore:** 10% dei pagamenti dei primi 12 mesi, in un'unica volta.
- **Agente:** 10% ricorrente finché il cliente paga e il contratto è attivo.
- **Provvigioni libere (2026-12-31):** i 10% sopra sono solo la proposta; l'admin decide la percentuale per ogni partner e per singolo cliente (`docs/PIANO-TERRITORI.md`).
- **Referral:** un solo livello per chi porta il cliente, più le quote di zona degli agenti territoriali (decisione di Eros del 2026-12-31, sezione sotto), che non creano catene. L'attribuzione si registra già dalla Fase 1, anche per i clienti gratuiti.
- **Prima versione:** web app. Prima di un'app negli store si decide con i numeri della Fase 2.

## Fuori perimetro

Pagamenti degli ordini, consegne e rider; carte NFC; app negli store nella Fase 1; foto di Instagram e TikTok dentro la pagina tramite API di Meta nella Fase 1 (in Fase 2 solo se i clienti le chiedono, L11).
