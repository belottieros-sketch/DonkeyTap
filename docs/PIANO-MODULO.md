# Icona Modulo — richieste, prenotazioni, iscrizioni

Piano e schema approvati da Eros il 2026-12-25 («Approvato»). Ramo `t6-statistiche-partner`.

## Decisioni di Eros

| Domanda | Scelta |
| --- | --- |
| Tipi | Richiesta informazioni, richiesta di prenotazione (conferma il titolare, nessun calendario), iscrizione, domande scelte dal titolare |
| Avviso al titolare | Elenco nell'editor (Richieste), email, pallino nella Modalità titolare |
| Piano | Gratis per tutti; il collegamento a Mailchimp e simili (L10) resta Pro |
| Dopo l'invio | Messaggio di conferma (testo del titolare) e copia per email al visitatore, se la chiede |

## Cosa c'è

| Parte | Dove |
| --- | --- |
| Database | migrazione `…_tile_forms.sql`: tipo `form` acceso, `is_valid_form_config` (tipo, introduzione, 1–12 domande di 9 tipi, scelte 2–10, conferma); `form_settings` (email di avviso, solo membri; `notify_sealed` cifrata dal server); `form_submissions` (copia delle risposte con le domande del momento, stato `new`/`read`/`closed`, solo membri: leggono, cambiano lo stato, cancellano); `submit_form` (pagina pubblicata, icona visibile e nelle sue date, ricontrollo delle risposte, 3 al giorno per rete su ogni pagina e 30 all'ora per pagina, copia al visitatore una volta al giorno per indirizzo); `owner_panel.requests_new`; `run_retention` (chiuse 90 giorni, tutte 12 mesi) |
| Logica | `src/lib/tiles/form.ts` (schema, tipi pronti in 5 lingue, controlli delle risposte uguali al database), `src/lib/editor/form-editor.ts` (domande, testi, email, CSV) |
| Schermata | `FormPanel` in `phone-screen.tsx` e `form-view.tsx`: domande nella lingua del visitatore, consenso con link alla privacy, «Mandami una copia via email» se c'è una domanda email, Turnstile; nell'anteprima dell'editor il modulo non si invia |
| Invio | `src/app/form-actions.ts`: controlli, Turnstile, `submit_form`, avviso al titolare (rispondendo all'email si risponde al visitatore) e copia al visitatore con Resend (`src/lib/form-mail.ts`) |
| Editor | nuova icona → tipo pronto → `/app/p/{id}/modulo/{icona}` (domande, testi, «Ricomincia da un tipo»), `…/domanda/{id|nuova}`; `/app/p/{id}/richieste` (email di avviso, Rispondi, Chiama, Letta, Chiudi, Riapri, Elimina, CSV in `…/richieste/csv`); numero delle nuove nel profilo; pallino sul tasto del titolare |
| Test | `tests/db/tile-forms.rls.test.ts` (due account), `tests/unit/form.test.ts`, `tests/e2e/tile-form.spec.ts` (360 px) |

## Email del titolare: perché cifrata

Il visitatore manda la richiesta con la chiave pubblica del database: tutto ciò che `submit_form` restituisce lo potrebbe leggere chi chiama le API direttamente. Per avvisare il titolare senza rivelare il suo indirizzo, il server cifra l'email quando il titolare la salva (`FORM_NOTIFY_SECRET`, AES-256-GCM) e `submit_form` restituisce solo la versione cifrata, che il server decifra prima di mandare l'avviso.

Per accendere le email servono due variabili su Vercel (Production e Preview), solo lì:

- `RESEND_API_KEY` (già prevista per licenze e messaggi);
- `FORM_NOTIFY_SECRET`: almeno 32 caratteri a caso, da non cambiare (cambiandola, i titolari devono salvare di nuovo l'email).

**Accese in produzione il 2026-12-25** (chiave Resend «DonkeyTap Vercel», solo invio per `donkeytap.com`; provata da Eros: arrivano l'avviso al titolare e la copia al visitatore).

Senza, le richieste arrivano comunque in Richieste e il pallino funziona. Le email già salvate prima della chiave vanno salvate di nuovo.

## Da far rivedere

- Il testo del consenso («I miei dati vanno a {pagina}, che li usa per rispondermi») e la privacy: il professionista. I dati del modulo vanno al titolare, a differenza di Salva e della rubrica.

## Prova dal telefono

1. `/app` → una pagina → **Icone** → **Aggiungi un'icona** → **Modulo**, nome «Prenota un tavolo», tipo **Richiesta di prenotazione**, **Salva**.
2. Nella pagina del modulo: **Aggiungi una domanda** (es. «Dove preferisci?», tipo Scelta, «Sala» e «Terrazza» su due righe); scrivi un messaggio dopo l'invio.
3. **Richieste ricevute e avviso per email**: scrivi la tua email e **Salva**.
4. Pubblica la pagina, aprila da un altro telefono (o in una finestra anonima), tocca **Prenota un tavolo**, compila e invia.
5. Torna all'editor: accanto a **Richieste** c'è 1; sulla tua schermata il tasto del titolare ha il pallino rosso. Apri la richiesta, prova **Chiama**, **Segna come letta**, **Scarica in CSV**.
