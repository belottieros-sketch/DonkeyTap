# Agenti territoriali e provvigioni — proposta (2026-12-31)

Stato: **proposta, da confermare da Eros** prima di scrivere la migrazione.

## Decisioni di Eros (2026-12-31)

1. La provincia di un cliente si prende **dall'indirizzo della pagina**: il titolare sceglie paese e provincia quando crea la pagina, l'admin può correggerla.
2. Se il cliente arriva dal link di un altro agente o segnalatore, **prendono entrambi**: chi l'ha portato la sua % (regole di oggi) e l'agente di zona una quota in più.
3. La % di zona si imposta **per ogni agente** quando gli si assegna la zona.
4. Livelli: **provincia, regione, paese**. **Ogni livello che ha un agente prende la sua quota** (es. provincia 5% + regione 2% + paese 1%).
5. **Dove non c'è agente, la quota resta all'azienda**: nessuna provvigione calcolata.
6. Un'organizzazione con pagine in più province: la quota di zona si **divide in proporzione alle pagine pubblicate** in ogni provincia.
7. **Un solo agente per zona** alla volta; se lo si cambia, il nuovo vale dalle fatture successive.

## Regola da aggiornare

CLAUDE.md dice oggi «Referral: un solo livello». Con il punto 2 la regola diventa: **un solo livello di referral (chi porta il cliente) più le quote di zona**, che non dipendono da chi ha portato il cliente. Le quote di zona non creano catene (un agente non guadagna sui clienti degli agenti che ha portato lui).

## Dati (migrazione nuova, una)

| Tabella | Campi |
| --- | --- |
| `territories` | `id`, `country` (ISO a 2 lettere), `level` (`country`, `region`, `province`), `code` (es. `ES`, `ES-CN`, `ES-TF`), `parent_id`, `name` per lingua, `active`. Dati, non codice: si aggiungono e correggono dall'admin |
| `profiles.territory_id` | provincia della pagina (o la regione, nei paesi senza province come la Svizzera, dove i cantoni sono il livello regione), facoltativa; scelta in `/crea`, «Nuova pagina» e Dati della pagina; l'admin la corregge |
| `territory_agents` | `territory_id`, `partner_id`, `percent` (0–50), `starts_on`, `ends_on`; vincolo: un solo agente attivo per zona nello stesso periodo |
| `commissions` | registro delle provvigioni: `invoice_id`, `partner_id`, `role` (`referral` o `territory`), `territory_id`, `percent`, `share` (parte di pagine, es. 2/3), `base_cents` (imponibile, senza IGIC), `amount_cents`, `currency`, `status` (`due`, `paid`, `void`), `paid_on`. Mai modificato a mano negli importi |

Paesi caricati all'inizio: **Spagna** (17 comunità autonome e 2 città autonome; 50 province), **Italia** (20 regioni, province e città metropolitane), **Svizzera** (26 cantoni). Altri paesi si aggiungono dall'admin.

## Come si calcolano

- Quando una fattura viene **segnata pagata**, il database scrive le righe in `commissions`:
  - **referral:** se l'organizzazione ha un'attribuzione (`referrals`), con le regole del tipo di partner (segnalatore 10% sui pagamenti dei primi 12 mesi; agente 10% ricorrente finché il contratto è attivo);
  - **zona:** per ogni provincia delle pagine pubblicate, con la sua parte (pagine in quella provincia / pagine pubblicate), e per ognuno dei suoi livelli (provincia, regione, paese) che ha un agente attivo nella data della fattura: imponibile × parte × % dell'agente.
- Se la fattura torna «da incassare» o viene **annullata con rettificativa**, le provvigioni non ancora pagate diventano `void`; quelle già pagate restano e si compensa una riga negativa.
- Arrotondamento al centesimo per riga; i resti restano all'azienda.

## Pagine

- **Admin → Territori:** elenco per paese → regione → provincia, con agente e % di ogni zona; assegna, cambia, togli (con data). Pagine dell'organizzazione senza provincia segnalate «da completare».
- **Admin → Provvigioni:** per agente e per mese: da pagare, pagate; «Segna pagate» per un agente fino a una data; CSV per il commercialista.
- **Panoramica:** nuova voce «Provvigioni» nell'economia, sottratta nel margine.
- **Area partner (`/app/partner`):** le sue zone con %, i clienti della zona (nome dell'attività e piano, nessun dato personale), provvigioni maturate e pagate.
- **Editor:** campo Provincia in Dati della pagina; in `/crea` e «Nuova pagina» la scelta paese → provincia (predefinita: il paese dell'organizzazione).

## Test

- Permessi con due account: un agente vede solo le sue zone, i suoi clienti e le sue provvigioni; nessun titolare vede le provvigioni.
- Calcolo: caso Tenerife con agente di provincia, regione e paese; zona senza agente (resta all'azienda); organizzazione con 2 pagine a Tenerife e 1 a Gran Canaria (2/3 e 1/3); cliente portato dal link di un altro agente (entrambi); rettificativa.
- e2e a 360 px: assegnazione della zona, fattura pagata, provvigione visibile all'agente.

## Da verificare fuori dal codice

- Il contratto con gli agenti (testo del professionista) deve dire come si calcolano le quote di zona e quando si pagano.
- Le provvigioni pagate sono costi: chiedere al gestor come documentarle (fattura dell'agente o autofattura).
