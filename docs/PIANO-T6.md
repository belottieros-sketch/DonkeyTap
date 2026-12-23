# T6 – Statistiche, bozze regalo, segnalatori e agenti, admin, privacy

**Stato:** piano proposto il 2026-12-22, in attesa dell'ok di Eros. Niente codice né migrazioni prima dell'ok.

**Fatta quando:** una bozza preparata da un agente viene riscattata da un titolare con il codice, e l'attribuzione all'agente resta registrata (`docs/SPEC.md`, tappe).

## Decisioni di Eros del 2026-12-22

| Tema | Scelta |
| --- | --- |
| Bozze regalo | Le preparano **admin e agenti**, con l'editor di oggi; l'admin può assegnarle a un agente |
| Segnalatori e agenti | Nel T6 vedono **il loro codice, il link da condividere e l'elenco dei clienti portati** (nome e data); compensi solo con i pagamenti (Fase 2) |
| Statistiche | **Riepilogo e grafico** per giorno, periodo 7 / 30 / 90 giorni, per pagina e totale dell'organizzazione |
| Admin | **Doppio fattore obbligatorio** (app di autenticazione, TOTP di Supabase) |

## Proposte da confermare

Le voci P1–P7 sono proposte mie: si fanno solo se Eros le conferma, una per una.

| N. | Proposta | Perché |
| --- | --- | --- |
| P1 | Il codice di un segnalatore o di un agente vale anche come **codice d'invito**: chi lo usa può creare le sue pagine senza un altro codice | Oggi senza invito un titolare non entra; così il link del segnalatore basta da solo |
| P2 | Segnalatori e agenti li crea **solo l'admin**, dall'email di un account esistente; più avanti si può aprire "Diventa segnalatore" a tutti | Controllo sui codici finché non ci sono contratti e pagamenti |
| P3 | Il codice di una bozza regalo **scade dopo 60 giorni** (l'admin può rinnovarlo). Finché non è riscattata, la bozza **non si può pubblicare**, nemmeno dall'agente | "La bozza resta privata finché il titolare non la accetta" (SPEC) |
| P4 | Dopo il riscatto l'agente **esce dall'organizzazione** del titolare; può restare come collaboratore solo se il titolare lo invita | I dati sono del titolare |
| P5 | **Pulizia automatica** nel database (pg_cron di Supabase, una volta al giorno): statistiche oltre 24 mesi, tentativi PIN e d'invito vecchi | Conservazione decisa: 24 mesi (CLAUDE.md) |
| P6 | Tasto **"Segnala questa pagina"** in fondo alla scheda Salva della schermata pubblica: motivo da un elenco e testo facoltativo, senza dati di chi segnala; le segnalazioni arrivano all'admin | SPEC, Sicurezza: "ogni pagina ha un tasto per segnalare" |
| P7 | Un titolare **unico proprietario** può cancellare il suo account solo dopo aver eliminato l'organizzazione; le pagine diventano "non più disponibili" e i loro QR aprono quell'avviso, non un errore | Oggi chi è in un'organizzazione non può cancellarsi (T5.5). Il QR non sparisce in silenzio (principio 4) |

## Segnalazioni (non scelgo io)

- **Prezzo della versione Pro:** la specifica lo vuole deciso entro il T6. Non blocca il lavoro, perché i prezzi non si mostrano ai clienti, ma resta una decisione tua.
- **Compensi:** il T6 registra solo chi ha portato chi. Il calcolo del 10% e il riepilogo mensile arrivano con Stripe (Fase 2); oggi non ci sono importi su cui calcolarli.
- **"Prenotazione" nelle statistiche (R5):** oggi un tocco su "Prenota" è contato come link. Nel riepilogo lo mostro nella lista delle icone più toccate, con il nome dell'icona. Un contatore a parte servirebbe solo con una modifica allo schema dei tocchi.

## Schema del database (da confermare prima delle migrazioni)

Cinque migrazioni `…_t6_*`, una per argomento. Ogni tabella nuova ha la RLS dal primo giorno.

### 1. `…_t6_partners.sql`: segnalatori, agenti, attribuzioni

| Tabella | Campi | Chi legge / scrive |
| --- | --- | --- |
| `partner_kinds` | `kind` (`referrer`, `agent`), nomi in 5 lingue, `percent` (10), `months` (12 per il segnalatore, null = finché paga), `recurring` | Tutti leggono; solo l'admin modifica. Percentuali come dati, mai nel codice |
| `partners` | `id`, `user_id` (unico), `kind`, `code` (8 caratteri casuali, unico, immutabile), `active`, `created_by`, `created_at` | Il partner legge la sua riga; l'admin tutto |
| `referrals` | `organization_id` (chiave: **una sola attribuzione per organizzazione**, la prima vale), `partner_id`, `source` (`code`, `link`, `gift`), `created_at` | Il partner vede le proprie (solo nome dell'organizzazione e data, tramite funzione); l'admin tutto; nessuno modifica |

Funzioni:
- `start_organization` accetta anche il codice di un partner (P1) e registra l'attribuzione.
- `my_partner()` restituisce codice, link e clienti portati.
- `admin_set_partner(email, kind, active)` (solo admin con doppio fattore).

Il link è `/crea?ref={codice}`: il codice resta in un cookie tecnico `dt_ref` per 30 giorni (non di profilazione) e si propone nel benvenuto.

### 2. `…_t6_gift_drafts.sql`: bozze regalo

| Tabella | Campi | Chi legge / scrive |
| --- | --- | --- |
| `gift_drafts` | `organization_id` (unica), `code_hash` (sha256, il codice in chiaro si vede una volta sola), `created_by`, `partner_id` (agente a cui va l'attribuzione), `expires_at`, `redeemed_by`, `redeemed_at` | Chi l'ha creata e l'admin; il titolare solo tramite il riscatto |

- **Creazione:** `create_gift_draft(nome, tipo)`, per agenti attivi e admin. Crea un'organizzazione "in regalo" con l'agente come membro temporaneo; poi si usa l'editor di sempre.
- **Pubblicazione:** un trigger su `profiles` impedisce `published` finché la bozza non è riscattata (P3).
- **Riscatto:** `/riscatta/{codice}` (in SPEC `/claim`, qui in italiano come le altre rotte), poi accesso o registrazione, contratto e `redeem_gift_draft(codice)`. Il titolare diventa `owner`, l'agente esce (P4) e si registra `referrals` con `source = gift`.
- **Tentativi:** limitati come per il PIN (5 errori in 15 minuti per rete, codice di rete senza indirizzo IP).

### 3. `…_t6_stats.sql`: statistiche (R5)

Nessuna tabella nuova: legge `events` (contatori giornalieri, già dal T3) e `saved_profiles`.

- `get_profile_stats(profilo, giorni)`: totali per tipo, serie per giorno e icone più toccate. Solo i membri della pagina, con un periodo massimo di 400 giorni.
- `get_organization_stats(organizzazione, giorni)`: lo stesso, sommato su tutte le sedi.
- Grafico in SVG disegnato sul server (nessuna libreria nuova), leggibile a 360 px, con testi alternativi.

### 4. `…_t6_admin.sql`: admin con doppio fattore e registro

| Tabella | Campi |
| --- | --- |
| `audit_log` | `id`, `actor_id`, `action`, `target_type`, `target_id`, `details` (JSON senza dati personali dei visitatori), `created_at`; solo l'admin legge, nessuno modifica |

- `is_platform_admin()` richiede `platform_role = 'admin'` **e** la sessione con doppio fattore (`aal2` nel token); senza, l'admin non vede nulla.
- Funzioni admin, ognuna con una riga nel registro:
  - verifica, sospensione e riattivazione di una pagina, segno fondatore;
  - moduli accesi per pagina (`entitlements`);
  - partner;
  - rinnovo di una bozza regalo;
  - segnalazioni (P6).

### 5. `…_t6_privacy.sql`: conservazione e segnalazioni

| Tabella | Campi |
| --- | --- |
| `abuse_reports` (P6) | `id`, `profile_id`, `reason` (elenco fisso), `note` (≤ 500 caratteri), `status` (`open`, `closed`), `created_at`, `closed_at`; si inserisce solo tramite funzione, con limite per rete |

- Pulizia giornaliera (P5): `events` e `app_stats` oltre 24 mesi, `abuse_reports` chiuse oltre 90 giorni.
- `delete_my_account` esteso (P7).
- `export_my_data` esteso a organizzazioni, pagine, attribuzioni e bozze.

## Cosa si vede

| Dove | Cosa |
| --- | --- |
| `/app/p/{id}/statistiche` | Riepilogo, grafico, icone più toccate, scelta 7 / 30 / 90 giorni |
| `/app/statistiche` | Totale di tutte le sedi e confronto tra le pagine (chi ne ha più di una) |
| `/app/partner` | Codice, link da copiare e condividere, clienti portati. Per gli agenti anche "Prepara una bozza regalo" e l'elenco delle bozze con lo stato (in attesa, riscattata, scaduta) |
| `/riscatta/{codice}` | "Questa pagina è stata preparata per te": anteprima, accesso, contratto, conferma |
| `/app/admin` | Dopo il doppio fattore: pagine (cerca, verifica, sospendi, fondatore, moduli), partner, bozze regalo, segnalazioni, codici d'invito (già oggi), registro |
| `/app/admin/sicurezza` | Attivazione del doppio fattore con il QR per l'app di autenticazione |
| `/privacy`, `/cookie` | Pagine con segnaposto evidenti per il professionista |

Tutti i testi in 5 lingue, a 360 px senza scorrimento orizzontale, anche in russo.

## Ordine di lavoro

1. Migrazioni e test dei permessi (`tests/db/t6-*.rls.test.ts`, sempre con due account): un partner non vede i clienti di un altro; un agente non pubblica una bozza; un titolare non legge le statistiche di un altro; senza doppio fattore l'admin non vede niente.
2. Statistiche (la parte che i titolari vedono subito).
3. Partner e attribuzione con codice e link.
4. Bozze regalo e riscatto.
5. Admin con doppio fattore, registro e segnalazioni.
6. Privacy: pulizia, cancellazione ed esportazione estese, pagine legali.
7. e2e a 360 px e 1280 px, compreso il percorso "agente prepara, titolare riscatta, attribuzione registrata". Poi documenti, CLAUDE.md, ramo `t6-…`, e infine main con il tuo ok.

## Chiusura (2026-12-23)

T6 chiusa: in `main` e provata da Eros dal telefono. Un agente (codice XSWUW547) ha preparato la bozza regalo «Bar Tahiti»; un secondo account (Outlook) l'ha riscattata con il codice; in Admin → Partner l'attribuzione «bozza regalo» è registrata e l'agente ha 1 cliente. Durante la prova: titolo «Admin» nelle pagine dell'admin, niente bozze doppie, codice regalo ripulito da punto finale e minuscole, email di accesso da `accesso@donkeytap.com` (Resend, dominio verificato in UE). Aggiunta la Modalità titolare (`docs/PIANO-T6.1.md`).

## Stato (2026-12-22)

Fatto sul ramo `t6-statistiche-partner`: 6 migrazioni `…_t6_*`, statistiche, area partner e link `/crea?ref`, bozze regalo e `/riscatta`, admin con doppio fattore, segnalazioni, QR ritirati, elimina organizzazione, `/privacy` e `/cookie`. 208 test Vitest e 85 Playwright verdi (compreso `tests/e2e/t6.spec.ts`: un agente prepara la bozza, il titolare la riscatta, l'attribuzione resta). Manca la prova di Eros dal telefono, poi `main`.

## Prova dal telefono (alla fine)

Prima ti guido ad attivare il doppio fattore per il tuo account admin; poi:

1. Dall'admin fai di un secondo account un agente.
2. Con quell'account prepari una bozza regalo e annoti il codice.
3. Con un terzo indirizzo la riscatti.
4. Nell'admin controlli che la pagina sia attribuita all'agente.
5. Guardi le statistiche di Pontoglio.
