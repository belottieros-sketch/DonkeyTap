# Piano: dominio donkeytap.com e ambiente dei clienti veri

Proposta del 2026-12-23, **da approvare**. Decisioni di Eros dello stesso giorno:

- nuovo progetto Supabase solo per i clienti veri;
- per ora tutto su un dominio (`donkeytap.com/q/…`, `/p/…`, `/app`), sottodomini più avanti;
- home con una presentazione e il pulsante «Crea la tua pagina» (chi arriva da un QR va direttamente alla pagina e non la vede);
- `donkeytap.ch` non ancora comprato.

## Perché serve

Un QR stampato con `donkeytap.com/q/{codice}` è per sempre (principio 4) e il suo codice vive nel database. Il database di prova `donkeytap-prova` non va bene per questo: a ogni pubblicazione ricarica gli esempi, e sul piano Free va in pausa dopo una settimana senza visite. Per questo i clienti veri vanno in un progetto a parte.

## Come sarà dopo

| Indirizzo | Ramo e database | A cosa serve |
| --- | --- | --- |
| `donkeytap.com` | `main` → Supabase **`donkeytap`** (nuovo, Frankfurt) | Clienti veri: QR, pagine, editor, admin |
| `www.donkeytap.com` | rimanda a `donkeytap.com` | — |
| `prova.donkeytap.com` | ramo `prova` → Supabase **`donkeytap-prova`** | Esempi, demo (Borza), test automatici sull'indirizzo pubblicato |
| `donkeytap.vercel.app` | rimanda a `donkeytap.com` | Resta solo per i link già condivisi |

- Il ramo `prova` si allinea da solo a `main` quando la CI è verde, quindi la prova ha sempre lo stesso codice della produzione.
- **Da qui in poi «porta in main» vuol dire «pubblica per i clienti veri».** Te lo chiederò sempre in modo esplicito.

## Passi

Ogni passo lo fai tu dal pannello, guidato. Le chiavi non passano mai dalla chat.

### 1. Nuovo progetto Supabase `donkeytap`

1. Crea il progetto in DonkeyLab, regione Central EU (Frankfurt), con una password del database nuova. Salvala nel tuo gestore di password.
2. Configura Auth come nella prova:
   - SMTP di Resend, mittente `accesso@donkeytap.com`;
   - modello dell'email con il codice;
   - doppio fattore TOTP acceso;
   - Site URL `https://donkeytap.com`;
   - Redirect URL `https://donkeytap.com/auth/callback`.
3. Aggiungi su GitHub i segreti `SUPABASE_PROD_PROJECT_REF` e `SUPABASE_PROD_DB_PASSWORD`.
4. Preparo un nuovo workflow, **Migrazioni produzione**:
   - applica solo le migrazioni, **mai** il seed né le demo;
   - parte dopo la CI verde di `main`, oppure a mano.
5. Dopo la prima migrazione:
   - il tuo account diventa admin con una riga SQL;
   - attivi il doppio fattore;
   - crei i primi codici d'invito.

**Piano Supabase:** Free va bene per provare. Prima di stampare il primo QR per un cliente serve **Pro** (circa 25 $ al mese), che non va mai in pausa. Va confermato prima della stampa.

### 2. Vercel

1. Variabili d'ambiente:
   - **Production**: le chiavi pubbliche del nuovo progetto, più `NEXT_PUBLIC_SITE_URL` e `QR_BASE_URL` uguali a `https://donkeytap.com`;
   - **Preview**: restano quelle della prova, con `https://prova.donkeytap.com`.
2. Domini:
   - `donkeytap.com` (Production);
   - `www.donkeytap.com` che rimanda al dominio principale;
   - `prova.donkeytap.com` collegato al ramo `prova`.
3. Per i test automatici su `prova.donkeytap.com` serve il «Protection Bypass for Automation» di Vercel, come segreto su GitHub.

### 3. DNS su Aruba

Aggiungi i record che Vercel mostra, di solito:
- un record **A** per `donkeytap.com`;
- un **CNAME** per `www` e uno per `prova`.

Non vanno toccati:
- i record di Resend (`resend._domainkey`, `send`, `rsend`, `_dmarc`);
- gli MX della posta Aruba;
- i name server.

### 4. Codice (lo preparo io, con i test)

- **QR di prova riconosciuti**: oggi `isFinalQrBase` considera definitivo ogni indirizzo che non sia `vercel.app` o locale. Va cambiato: `prova.donkeytap.com` deve continuare a stampare «PROVA – non stampare». Sono definitivi solo `donkeytap.com` e, in futuro, `donkeytap.ch`.
- **Home `/`**: presentazione di DonkeyTap e pulsante «Crea la tua pagina» (`/crea`), in 5 lingue e a 360 px. Lo stato del servizio resta su `/api/health`. Ti mostro una bozza prima di pubblicarla.
- **Rimandi**: `www` e `donkeytap.vercel.app` verso `donkeytap.com` (dalle impostazioni di Vercel, senza codice se possibile).
- **CI**: il ramo `prova` viene allineato e il workflow delle migrazioni per la produzione si aggiunge a quello della prova, che resta.
- Aggiorno `CLAUDE.md`, `.env.example` e `docs/SPEC.md` (indirizzi).

### 5. Controllo prima della prima stampa

1. `https://donkeytap.com/api/health` risponde ok con il database della produzione.
2. Crei una pagina tua, scarichi il QR **senza** la scritta «PROVA» e lo inquadri dal telefono.
3. Cambi la destinazione del QR: lo stesso QR apre quella nuova.
4. Solo dopo questi controlli si stampano i QR dei clienti.

## Da decidere più avanti

- **Pagine reali oggi nella prova** (Casa Pinco, Villa Melograno, Jamón y Mojo, Pontoglio): rifarle a mano nella produzione, oppure preparo una conversione da eseguire una volta sola con il tuo ok. I loro QR di prova non vanno comunque stampati.
- **Sottodomini** (`app.donkeytap.com`, `{nome}.donkeytap.com`): servono un DNS jolly e l'accesso condiviso sul dominio. Si aggiungono dopo, senza toccare i QR stampati.
- **`donkeytap.ch`**: quando è comprato, diventa un secondo indirizzo base dei QR per i clienti svizzeri.

## Cosa resta uguale

- I test girano come oggi sul Supabase locale.
- La prova continua a ricaricare esempi e demo.
- Nessuna chiave segreta entra nell'app: solo chiavi pubbliche e RLS.
