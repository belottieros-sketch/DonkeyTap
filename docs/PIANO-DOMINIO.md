# Piano: dominio donkeytap.com e ambiente dei clienti veri

Approvato da Eros il 2026-12-23. Decisioni di Eros dello stesso giorno:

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

## Il sito del brief (`docs/BRIEF-SITO.md`): decisioni del 2026-12-23

Il brief del sito è arrivato dopo questo piano. Eros ha deciso così:

1. **Prima il dominio, poi il sito.** Si collega subito `donkeytap.com` con il database dei clienti e una home semplice, così si possono stampare i QR dei primi clienti. Il sito completo del brief si costruisce a fasi su un ramo a parte, con anteprima, e sostituisce la home quando Eros lo approva.
2. **Pagine su `donkeytap.com/{nome}`**, non più su `/p/{nome}`:
   - elenco di nomi riservati che nessuno può scegliere (lingue, prezzi, accedi, app, api, blog, pagine legali…), con il controllo dei nomi già usati;
   - `/p/{nome}` continua a funzionare e rimanda al nuovo indirizzo;
   - un nome lasciato da un cliente che lo cambia non va riassegnato;
   - i QR stampati (`/q/{codice}`) non cambiano.
   Questo supera la riga di `CLAUDE.md` su `{slug}.donkeytap.com`: va aggiornata quando si fa.
3. **Registrazione libera, con protezioni.** Chi arriva da Google crea la pagina da solo, partendo dal nome con il controllo della disponibilità. Limiti contro lo spam, contratto prima di pubblicare, sospensione dall'admin. Codici d'invito, link dei partner e bozze regalo restano per l'attribuzione. Lo schema del database va proposto prima di scrivere la migrazione.
4. **Piani e prezzi si decidono alla fine.** Fino ad allora il sito non mostra prezzi.

Restano aperte, dal brief:
- società che fattura;
- servizio di pagamento;
- prezzi dei plugin;
- colore principale (oggi l'azzurro `#0e7490`/`#22b8cf` dell'editor);
- `donkeytap.ch` come sito proprio o rimando.

Già risolto:
- nome: logo **DONKEY LAB** sopra e **Digital Tap** sotto, prodotto DonkeyTap;
- file del marchio in `assets/brand-originals/`.

Da ricordare prima del lancio commerciale:
- il piano Hobby di Vercel è solo per uso non commerciale e va passato a Pro;
- Supabase va passato a Pro prima della prima stampa.

## Ordine del lavoro

1. **Dominio** (questo piano, passi 1–5) con una home semplice: presentazione e «Crea la tua pagina».
2. **Registrazione libera**: prima lo schema da approvare, poi il codice e i test.
3. **Indirizzi `donkeytap.com/{nome}`**: nomi riservati, rimandi da `/p/…`, test.
4. **Sito del brief**, fasi 2–5 (home con telefono interattivo, pagine del lancio, cinque lingue e SEO, consenso e conversioni), ognuna in anteprima.
