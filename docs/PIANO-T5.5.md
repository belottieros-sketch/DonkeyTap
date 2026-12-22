# T5.5 – Account dell'ospite, rubrica (U1) e web app installabile (W1, W2)

**Chiusa il 2026-12-22**, provata da Eros dal telefono (iPhone): accesso con il codice via email, Salva nella rubrica, scelta della lingua, invito a installare, rubrica e schede di Pontoglio senza rete. Restano da impostare online le email da donkeylab.es, Google e Apple (sotto, «Da impostare online»).

## Correzioni dopo la prima prova (2026-12-22)

- **Lingua:** il browser di Eros dichiarava l'inglese pur con il telefono in italiano; in fondo a Entra, Rubrica e Account ora si sceglie la lingua.
- **Installa:** su iPhone nessun sito può avviare l'installazione e l'App Store resta in Fase 2; l'invito è una riga sotto la rubrica, i passaggi compaiono solo toccando «Come fare».
- **Senza rete:** le pagine aperte navigando dentro l'app non passavano dal service worker; ora la pagina gli manda quelle da tenere (`dt-warm`), schede comprese, e un aggiornamento non svuota più la memoria.

## Decisioni di Eros del 2026-12-21

- **Accesso:** codice via email (senza password e senza invito) più Google e Apple. Google e Apple si accendono con la variabile `AUTH_PROVIDERS` quando sono impostati in Supabase. Apple aspetta l'Apple Developer Program (99 USD l'anno), che Eros attiverà a lavoro finito.
- **Icona sulla Home:** apre la rubrica; chi non è collegato vede la pagina per entrare.
- **W1 e W2 subito** (nella specifica erano in Fase 2): tasto Installa su Android, passaggi illustrati su iPhone. Le notifiche (W3) restano in Fase 2.
- **Senza connessione:** rubrica e pagine già viste (service worker scritto a mano), mai codici, password o PIN.
- **Email:** si spediscono da **donkeylab.es** finché il dominio definitivo non è collegato. Il passaggio richiede solo i DNS del dominio nuovo su Resend e il mittente in Supabase.
- **Icona dell'app:** l'icona "Digital Tap" di Eros (D e L con l'asino), scelta il 2026-12-21 tra le due che ha mandato; originali in `assets/brand-originals/icona-*.svg`, PNG con `npm run app:icons`.

## Cosa c'è

| Cosa | Dove |
| --- | --- |
| Database | `…_t55_address_book.sql`: `saved_profiles` (RLS: solo le proprie righe), `save_profile`, `unsave_profile`, `get_address_book`, `is_profile_saved`, `export_my_data`, `delete_my_account`, evento `save_account`, `app_stats` con `record_app_event` |
| Accesso | `/entra` (`src/app/entra/`), stesso modulo e azioni di `/accedi` con `guest=1`; Google/Apple da `signInWithProvider`, ritorno da `/auth/callback` |
| Salva | pulsante "Salva tutto in DonkeyTap" → `/rubrica?salva={slug}` → accesso, se serve → conferma |
| Rubrica | `/rubrica`: logo, nome, aperto/chiuso, case della vetrina, "Togli dalla rubrica"; le pagine tornate in bozza appaiono come "Non più disponibile" |
| Account | `/account`: email, "Scarica i miei dati" (`/account/dati`, JSON), Esci, Cancella l'account (con conferma). Chi è in un'organizzazione non può ancora cancellarsi: arriva con la privacy del T6 |
| Web app | `src/app/manifest.ts`, icone in `public/icons/` (`npm run app:icons`), `src/components/guest/app-runtime.tsx` (service worker, richiesta d'installazione), `install-prompt.tsx` |
| Senza rete | `public/sw.js`, pagina `/offline` in 5 lingue. All'uscita la rubrica esce dalla memoria del telefono |
| Numeri (W4) | salvataggi per pagina (`events.kind = save_account`), installazioni e guide iPhone aperte (`app_stats`, per giorno) |

Test: `tests/db/t55-address-book.rls.test.ts` (due ospiti e il titolare), `tests/e2e/guest.spec.ts` (360 px: registrazione, salvataggio, senza rete, iPhone, cancellazione).

## Da sapere

- Il titolare non vede mai chi ha salvato: solo il numero, nella dashboard del T6.
- Il pulsante "Continua con Apple" va rifatto secondo le linee guida di Apple quando si accende. Il logo di Google è quello ufficiale.
- Nella guida per iPhone le icone sono di lucide, non di Apple.
- La rubrica conserva al massimo 500 pagine per ospite; il service worker ne tiene 300 (schede comprese).

## Da impostare online (Eros, passo passo)

1. **Supabase → Authentication → URL Configuration:** Site URL `https://donkeytap.vercel.app`; in Redirect URLs aggiungere `https://donkeytap.vercel.app/auth/callback`.
2. **Email agli ospiti:** Resend con il dominio donkeylab.es (3 righe nei DNS), poi SMTP in Supabase. Finché manca, arrivano solo agli indirizzi del team di Supabase.
3. **Google:** credenziali OAuth su Google Cloud, inserite nel pannello di Supabase (mai in chat). Poi su Vercel `AUTH_PROVIDERS=google` e una nuova pubblicazione. Fino al dominio definitivo resta "in prova", solo per gli indirizzi aggiunti.
4. **Apple:** quando c'è l'account sviluppatore, poi `AUTH_PROVIDERS=google,apple`.

## Prova dal telefono

1. Apri https://donkeytap.vercel.app/p/borza-holidays → **Salva** → **Salva tutto in DonkeyTap**.
2. Scrivi la tua email, poi il codice che arriva → **Salva nella rubrica**.
3. Nella rubrica c'è Borza Holidays con l'elenco delle case: toccane una, si apre la sua pagina.
4. Riga **Installa l'app** sotto la rubrica: su iPhone tocca **Come fare** e segui i tre passaggi; su Android tocca **Installa**. DonkeyTap compare tra le app (e sulla Home, se la tieni lì).
5. Chiudi il browser e apri **DonkeyTap** tra le app: si apre la rubrica.
6. Metti il telefono in modalità aereo e riapri DonkeyTap: la rubrica e le pagine già viste si aprono lo stesso.
7. **Account** → **Scarica i miei dati**; poi, se vuoi, prova **Cancella l'account** con un indirizzo di prova.
