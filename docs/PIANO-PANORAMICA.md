# Panoramica del proprietario: numeri, clienti, fatture e costi (proposta)

Richiesta di Eros del 2026-12-31: una dashboard per il proprietario della piattaforma
con costi, fatturato con le fatture e margine; titolari e pagine; ospiti e web app;
uso; provenienza; elenco dei clienti (piano e pagine, statistiche, contatti, date).

Decisioni di Eros (2026-12-31):

- prima la Panoramica con i dati che esistono; Stripe resta per la Fase 2;
- fatture fatte da noi a mano dall'Admin; nel 2027 la società potrebbe passare in UK o
  in CH, quindi l'emittente e la serie delle fatture si cambiano dall'Admin, non nel codice.

**Rischio da segnalare:** se nel 2027 la società resta in Spagna (Canarie comprese),
arriva Verifactu: un programma che emette fatture deve essere a norma. Il nostro
registro andrebbe certificato oppure sostituito da un programma spagnolo già a norma.
Da verificare col gestor prima di allora.

## Cosa si vede

`/app/admin` diventa la **Panoramica**. I codici d'invito, oggi lì, passano a
`/app/admin/codici`. In alto c'è il periodo: questo mese, ultimi 30 giorni, anno,
sempre.

1. **Economia.** Si legge per valuta, senza conversioni.
   - Fatturato: imponibile e imposta delle fatture emesse.
   - Incassato: fatture segnate pagate.
   - Costi: ricorrenti e una tantum.
   - Margine: imponibile meno costi.
   - Abbonamenti attivi e incasso mensile ricorrente.
2. **Titolari e pagine.**
   - Organizzazioni: totale e nuove.
   - Pagine: pubblicate, in bozza e sospese.
   - Pagine **attive**: almeno una scansione o un tocco negli ultimi 30 giorni.
   - Organizzazioni **cancellate** nel periodo.
3. **Ospiti e web app.** Account degli ospiti, installazioni (`app_stats`), «Salva in
   DonkeyTap» (`events.save_account`).
4. **Uso.** Scansioni e tocchi per settimana, con un grafico SVG e la tabella equivalente.
5. **Provenienza.** Iscritti per `signup_source` (inviti, partner, bozze regalo, aperta)
   e per `came_from` (sito, campagne).

**Clienti** (`/app/admin/clienti`) ha una riga per organizzazione:
- nome ed email del titolare;
- piano, pagine usate e limite;
- scansioni e tocchi degli ultimi 30 giorni;
- date: iscrizione, prima pubblicazione, ultima attività.

Ci sono i filtri «paganti», «gratis» e «inattivi», e la ricerca. Ogni riga porta alle
statistiche complete (`/app/statistiche/{org}`, aperte anche all'admin) e alla scheda
del cliente: abbonamento, dati di fatturazione e fatture.

**Fatture** (`/app/admin/fatture`):
- elenco, nuova fattura dal cliente (con i dati già compilati), PDF;
- «Pagata» per segnare l'incasso;
- «Annulla», che crea una fattura rettificativa: le fatture emesse non si modificano e
  non si cancellano.

**Costi** (`/app/admin/costi`): voci come Vercel, Supabase, Aruba, Resend, iubenda, il
gestor o le provvigioni dei partner, con importo, valuta, frequenza (una tantum, mensile,
annuale) e date di inizio e fine.

## Schema proposto (una migrazione `…_owner_dashboard.sql`)

Ogni tabella è leggibile e modificabile solo da `is_platform_admin()` (sessione aal2),
con ogni modifica scritta in `audit_log`.

| Tabella | Campi |
| --- | --- |
| `subscriptions` | organizzazione, piano (`plans.key`), periodo (`monthly`/`yearly`), importo in centesimi, valuta, inizio, prossimo rinnovo, fine, stato (`active`, `ended`), nota; `source` (`manual`, poi `stripe`) e `external_id` vuoto finché non c'è Stripe |
| `billing_profiles` | organizzazione (una riga), ragione sociale, codice fiscale/NIF/VAT, indirizzo, CAP, città, paese, email per le fatture |
| `invoices` | serie e numero (progressivo per serie e anno, assegnato dal database, immutabile), data, organizzazione (`set null` se cancellata), copia dei dati del cliente e dell'emittente al momento dell'emissione, righe (descrizione, quantità, prezzo), imposta (nome e aliquota, es. IGIC 7 %), imponibile, imposta, totale, valuta, stato (`issued`, `paid`, `cancelled`), pagata il, fattura rettificata |
| `costs` | nome, categoria (`hosting`, `email`, `legal`, `marketing`, `commissions`, `other`), importo in centesimi, valuta, frequenza (`one_off`, `monthly`, `yearly`), inizio, fine, nota |
| `org_deletions` | giorno, quante: contatore delle organizzazioni cancellate, senza dati identificativi (trigger su `organizations`) |
| `billing_issuer` | una sola riga con i dati dell'emittente (nome, NIF, indirizzo, paese), serie delle fatture, imposta e valuta predefinite, nota in fondo (in fase di sviluppo preferita a `platform_settings`: campi con tipi e controlli propri) |

Funzioni:
- `admin_overview(periodo)`: tutti i numeri della Panoramica in una chiamata;
- `admin_list_customers(filtro, ricerca)`;
- `admin_issue_invoice` e `admin_cancel_invoice`, che assegnano il numero e bloccano le
  modifiche;
- `admin_set_subscription`, `admin_set_billing`, `admin_set_cost`.

Le fatture **non** entrano in `run_retention` e restano anche se l'organizzazione viene
cancellata, perché la legge chiede di conservarle per anni.

## Tappe

1. Migrazione e test dei permessi con due account: un non admin non legge nulla; un
   admin senza aal2 non legge nulla; le fatture emesse non cambiano.
2. Panoramica (numeri, grafico, periodo) e spostamento dei codici d'invito.
3. Clienti, scheda del cliente, abbonamento manuale e dati di fatturazione.
4. Fatture con PDF (`pdf-lib`, già nel progetto), Pagata e Annulla.
5. Costi e margine; testi in 5 lingue, e2e a 360 e 1280 px, documentazione.

Nessuna libreria nuova.

## Fatto (2026-12-31, ramo di lavoro)

- Migrazione `…_owner_dashboard.sql`: `billing_issuer`, `billing_profiles`, `subscriptions`, `invoices` (numeri consecutivi per serie e anno, mai modificabili né cancellabili: errore `DT010`; data prima dell'ultima `DT011`; emittente vuoto `DT012`), `costs`, `org_deletions`; funzioni `admin_overview`, `admin_list_customers`, `admin_get_customer`, `admin_issue_invoice`, `admin_set_invoice_paid`, `admin_cancel_invoice`; ogni modifica nel registro.
- Pagine: `/app/admin` (Panoramica), `/app/admin/clienti` (+ scheda), `/app/admin/fatture` (+ `/{id}/pdf?lang=`), `/app/admin/costi`; i codici d'invito sono passati a `/app/admin/codici`. Le statistiche `/app/statistiche/{org}` si aprono anche all'admin.
- Logica in `src/lib/billing.ts`, PDF in `src/lib/invoice-pdf.ts` (A4, Inter dei cartoncini QR, anche in cirillico), azioni in `src/app/app/admin/billing-actions.ts`.
- Test: `tests/db/owner-dashboard.rls.test.ts`, `tests/unit/billing.test.ts`, `tests/e2e/owner-dashboard.spec.ts` (telefono 360 px).
- Prima di emettere fatture vere: compilare i dati dell'emittente in Admin → Fatture e far confermare al gestor serie, imposta (IGIC) e testo in fondo.
