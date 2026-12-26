# Sito pubblico di donkeytap.com — piano (approvato da Eros il 2026-12-24)

Dal brief `docs/BRIEF-SITO.md`, fase 1 (analisi, domande, piano). Nessun codice prima dell'ok di Eros.

## Già risolto rispetto al brief

- Nome: **DonkeyTap**, logo «Donkey Lab» sopra e «Digital Tap» sotto (file in `public/brand/`).
- Dominio collegato, `www` reindirizzato, HTTPS ok; email automatiche con Resend; registrazione libera aperta con Cloudflare Turnstile; indirizzi riservati già in `reserved_slugs`.

## Decisioni di Eros (2026-12-24)

| Tema | Scelta |
| --- | --- |
| Prezzi | «Base gratis per sempre per i primi 1.000 clienti» + cosa conterrà il Pro, **senza cifre** finché non si decidono |
| Indirizzi | Passare a `donkeytap.com/nome` **prima della home**; `/p/nome` e i QR già stampati continuano a funzionare |
| Stile | **Impaginazione come Tapni**, **funzioni come Linktree**, **identità Donkey Lab**: in chiaro, accento verde del logo `#1FA198` |
| Contatti | `info@donkeytap.com` (casella da creare su Aruba) e segnaposto evidente per i dati della società |

### Come si traduce (principi, mai testi, immagini o layout copiati)

- **Da Tapni, l'impaginazione:** sfondo chiaro con sfumature morbide, schede arrotondate, un solo colore forte (il verde `#1FA198`), titoli grandi e brevi, molto spazio, barra in alto arrotondata con un solo pulsante principale, prova dal vivo del prodotto nella home.
- **Da Linktree, l'uso:** si parte subito scrivendo il nome della propria pagina, «Crea gratis» senza passaggi inutili, funzioni spiegate per cosa fanno (link, temi, QR, statistiche, contatti), piani facili da confrontare.
- **Sempre un prodotto Donkey Lab:** logo «Donkey Lab» sopra e «Digital Tap» sotto in alto a sinistra, «un prodotto Donkey Lab» con il collegamento a donkeylab.es nel piè di pagina e nella pagina Contatti, stesso verde e stesso tono di www.donkeylab.es.

## Fasi (ognuna in anteprima, poi l'ok di Eros, poi main)

| Fase | Cosa | Si vede su |
| --- | --- | --- |
| A | **Indirizzi corti**: `donkeytap.com/nome` diventa l'indirizzo principale; `/p/nome` porta lì; i QR aprono `/nome`; se un titolare cambia indirizzo il vecchio porta al nuovo e non si riassegna mai (tabella nuova `profile_slug_history`, schema da approvare prima della migrazione); riservati anche `es`, `en`, `it`, `de`, `ru` e le pagine del sito | prova.donkeytap.com |
| 2 | **Home in italiano**: promessa + campo `donkeytap.com/tuo-locale` con disponibilità e «Crea gratis»; **telefono interattivo** con 3 esempi (ristorante, casa vacanza, Comune) scritti nel sito, stessa grafica delle pagine vere, usabile col pollice, da tastiera e con le animazioni ridotte; come funziona in 3 passi; per chi è; vantaggi; prezzi in sintesi; domande frequenti; invito finale. Niente recensioni né numeri inventati | anteprima Vercel del ramo |
| 3 | **Altre pagine del lancio**: Prezzi, Ristoranti, Case vacanza, Generatore di QR gratuito, Domande frequenti, Contatti, pagine legali (segnaposto) | anteprima |
| 4 | **5 lingue e SEO**: `/es`, `/en`, `/it`, `/de`, `/ru` con selettore e lingua suggerita (mai forzata), titoli e immagini social per pagina e lingua, `hreflang` con `x-default`, sitemap, robots; testi da far rivedere a un madrelingua segnalati | anteprima |
| 5 | **Consenso, conversioni, email**: banner dei cookie (rifiutare facile quanto accettare), conversioni (registrazione, pagina pubblicata), UTM conservati fino alla registrazione, modulo contatti con Cloudflare | anteprima |
| E | **Estetica** (decisione di Eros del 2026-12-24): immagini e filmati con Higgsfield al posto dei segnaposto, posizione dei titoli, sfumature, sfondi, piccoli movimenti; una volta sola su tutte le pagine | anteprima |
| 6 | **Controlli finali**: velocità da telefono (LCP < 2,5 s, INP < 200 ms, CLS < 0,1), accessibilità WCAG 2.2 AA, link, QR e pagine esistenti; poi la pubblicazione | donkeytap.com, con l'ok |

## Immagini e filmati (decisione di Eros del 2026-12-24)

A sito finito si collega Higgsfield e lì si creano immagini e filmati. Fino ad allora le pagine hanno spazi segnaposto della misura giusta. Solo situazioni d'esempio, mai clienti o recensioni inventate; la chiave di Higgsfield va solo nelle impostazioni, mai in chat né nel codice.

## Da decidere più avanti (non blocca la fase A e la 2)

- Il verde `#1FA198` va anche nell'app (pulsanti dell'editor e della schermata)? Oggi l'app usa un altro turchese.
- Modulo contatti (fase 5): invio con Resend dal sito (serve una chiave nuova, solo su Vercel) oppure solo `info@`.
- Statistiche del sito (fase 5): quale strumento, solo dopo il consenso.
- Vercel Pro prima del lancio commerciale (il piano gratuito è per uso non commerciale); Supabase Pro prima di stampare QR per i clienti.

## Fase A — indirizzi corti (schema approvato il 2026-12-24, fatta sul ramo di lavoro)

Riusato lo storico del T1 (`slug_history`) invece di una tabella nuova: stesso risultato, nessun dato da spostare.

Oggi il titolare può cambiare l'indirizzo in «Nome, descrizione e logo»: il vecchio smette di funzionare e potrebbe prenderlo un altro.

| Cosa | Proposta |
| --- | --- |
| Tabella `profile_slug_history` | `slug` (chiave, mai riusabile), `profile_id` (null se la pagina è stata eliminata), `retired_at`. RLS attiva, nessun client la legge né la scrive |
| Trigger | quando un profilo cambia `slug`, il vecchio entra nello storico; quando un profilo viene eliminato, i suoi indirizzi (attuale e vecchi) restano nello storico con `profile_id` null |
| `slug_available` / `slug_check` | un indirizzo nello storico risulta preso, per sempre |
| `public.resolve_old_slug(slug)` | per i visitatori: l'indirizzo attuale della stessa pagina, solo se è pubblicata; altrimenti null |
| Indirizzi riservati | si aggiungono `es`, `en`, `it`, `de`, `ru` e le pagine del sito previste (`prezzi`, `ristoranti`, `case-vacanza`, `comuni`, `generatore-qr`, `domande`, `faq`, `contatti`, `blog`, `chi-siamo`, `segnalatori`, `agenti`) |

Nel sito:

- `donkeytap.com/{nome}` (con `/i/{icona}`, `/contatto`, `/segnala`) mostra la schermata; le pagine del sito hanno sempre la precedenza.
- `/p/{nome}` porta a `/{nome}` con un reindirizzamento permanente: i link già condivisi funzionano.
- `/q/{codice}` apre direttamente `/{nome}`: i QR già stampati non cambiano.
- Un vecchio indirizzo porta a quello nuovo; uno di una pagina eliminata risponde «pagina non trovata».
- Link interni, condivisione, file contatto, QR del computer, rubrica e pagine senza rete usano `/{nome}`.

## Fase 2 — home in italiano (sul ramo di lavoro, in attesa dell'ok di Eros)

Decisioni di Eros: promessa «Tutta la tua attività in un telefono»; telefono con esempi inventati, uno per tipo (servono per i filmati); campo del nome che porta a `/crea` con l'indirizzo già scritto, più un filmato dimostrativo; la home provvisoria resta su donkeytap.com fino a «Porta in main».

| Cosa | Dove |
| --- | --- |
| Pagina | `src/app/page.tsx`: menu, promessa con campo del nome, telefono interattivo, come funziona, per chi è, perché, prezzi (Base gratis, Pro «in arrivo», nessuna cifra), domande, chiusura, piè di pagina Donkey Lab con segnaposto della società |
| Testi | `messages/*.json`, sezione `site`: per ora l'italiano in tutti i file (le traduzioni arrivano con la fase 4) |
| Telefono | `src/components/site/demo-phone.tsx` con i dati inventati di `src/lib/site/demo-screens.ts` (5 tipi, 24 icone in prima pagina); le schede si aprono dentro il telefono, i link finti mostrano un avviso; disegnato solo nel browser |
| Campo del nome | `src/components/site/name-field.tsx` (`slug_check`) → `/crea?nome=…`, che `OpenSignupForm` riceve come `initialSlug` |
| Stile | classi `.site-*` in `globals.css`: bianco, verde del logo `#1FA198` per i dettagli, `#14827B` per i pulsanti (contrasto AA del testo bianco) |
| Filmati | segnaposto 9:16 per ogni esempio e 16:9 «Guarda come si crea», da riempire con Higgsfield a sito finito |
| Indicizzazione | solo sul dominio definitivo (`isFinalQrBase`) |

## Stile: donkeylab.es in chiaro (decisione di Eros del 2026-12-24)

Sostituisce l'impaginazione alla Tapni. Da donkeylab.es: titoli in **Comfortaa** con la seconda riga in corsivo verde che sfuma, testi in **Montserrat** (tutti e due con `next/font`, anche in cirillico), etichette «+ SEZIONE», aloni verdi sfumati negli angoli, schede molto arrotondate con il numero grande e tenue, menu a pillola al centro, pulsanti a pillola con la freccia nel cerchio bianco, fascia inclinata con le parole che scorrono (ferma con meno movimento), pannello verde per l'invito finale. Bianco al posto del nero. Stile in `src/app/site.css`, caricato solo dalle pagine del sito (`src/components/site/shell.tsx`).

## Fase 3 — pagine del lancio (sul ramo di lavoro, in attesa dell'ok di Eros)

| Pagina | Cosa |
| --- | --- |
| `/prezzi` | piani, tabella di confronto, domande sui prezzi; nessuna cifra |
| `/ristoranti`, `/case-vacanza` | `src/components/site/sector-page.tsx`: telefono con il solo esempio del tipo (`DemoPhone only`), cosa trova il cliente, tre passi, domande |
| `/generatore-qr` | `src/components/site/qr-generator.tsx`: QR fisso creato nel browser con `qrcode` (il link non va al server), PNG 1024 px e SVG; link controllati da `src/lib/site/qr-link.ts`; invito alla pagina DonkeyTap |
| `/domande` | domande divise per argomento |
| `/contatti` | email, Donkey Lab, segnalatori e agenti, segnaposto della società; il modulo arriva con la fase 5 |
| `/aviso-legal` | testo segnaposto in `legal_documents` (`legal_notice`), migrazione `…_site_pages.sql` che riserva anche `aviso-legal`, `aviso`, `note-legali` |

- Parti comuni in `src/components/site/shell.tsx` (menu, piè di pagina, titolo, sezioni, schede, passi, domande, fascia) e `widgets.tsx` (campo del nome, telefono, piani).
- Next tiene la pagina precedente nascosta dopo una navigazione: nei test contano solo gli elementi `:visible`.

### Aloni a specchio e testi centrati (decisione di Eros del 2026-12-24)

- Ogni sezione di `main` ha un alone in alto e uno in basso su lati opposti; l'alone in basso è centrato sul bordo e continua in quello in alto della sezione dopo, così la riga tra due sezioni non si vede. Le sezioni si alternano (destra/sinistra), l'ultima non ha l'alone in basso. Regole in `src/app/site.css`, intensità in `--site-glow`.
- Sezioni e schede senza immagini hanno i testi centrati; restano a sinistra solo le domande e la tabella dei prezzi.

## Fase 4 — 5 lingue e SEO (decisioni di Eros del 2026-12-24)

| Cosa | Dove |
| --- | --- |
| Indirizzi | inglese alla radice (`/prices`), le altre lingue sotto il codice con indirizzi tradotti (`/es/precios`, `/it/prezzi`, `/de/preise`, `/ru/ceny`, russo in lettere latine); mappa unica in `src/lib/site/routes.ts`; ogni pagina in `src/app` è una riga che chiama `sitePage(lingua, pagina)` (`src/components/site/site-page.tsx`), le pagine stanno in `src/components/site/pages/` |
| Vecchi indirizzi | `/prezzi`, `/ristoranti`… (fase 3) portano per sempre a `/it/…` con 308 (`OLD_SITE_PATHS`, `redirects` in `next.config.ts`); `/aviso-legal` a `/es/aviso-legal` |
| Database | migrazione `…_site_languages.sql`: riserva gli indirizzi inglesi alla radice e si ferma se una pagina di un cliente ne usa già uno |
| Lingua | selettore nella barra (da 64rem), nella tendina del telefono e nel piè di pagina; `LangHint` (`src/components/site/lang-hint.tsx`) propone la lingua del browser in quella lingua, mai un reindirizzamento; chi chiude non la rivede (`localStorage`) |
| Testi | `messages/*.json`, sezione `site`, in 5 lingue; esempi del telefono tradotti in `src/lib/site/demo-i18n.ts`; elenco da far rivedere in `docs/REVISIONE-TRADUZIONI.md` |
| SEO | `siteMetadata` in `src/components/site/shell.tsx`: titolo e descrizione per pagina e lingua, canonico, `hreflang` con `x-default` (inglese), Open Graph e Twitter; indicizzazione solo sul dominio definitivo, mai per le note legali (segnaposto) |
| Immagini dei link | `/api/og/{lingua}/{pagina}` (`next/og`, nessuna libreria nuova, Inter Bold da `assets/fonts/`), generate alla pubblicazione; titoli da `src/lib/site/page-text.ts` |
| Sitemap e robots | `src/app/sitemap.ts` (pagine del sito in 5 lingue con le alternative; per ora niente pagine dei clienti), `src/app/robots.ts` (sul sito di prova `Disallow: /`) |
| Telefono d'esempio | i titoli dentro il telefono sono `h2` (`ctx.heading`), così la pagina ha un solo `h1` |

### Correzioni del 2026-12-24 (dopo la fase 4)

- Gli aloni a specchio valgono solo per le sezioni del sito (`.site > main > *`): con `.site main > *` finivano anche dentro il `main` del telefono d'esempio e coprivano la foto di sfondo (errore introdotto con gli aloni, f8955cf). Un test in `tests/e2e/home.spec.ts` lo controlla.
- Logo della barra più grande (`.site-logo`: 44 px su telefono, 56 px da 64rem) e barra in vetro chiaro (bianco al 55 %, sfocatura con colori più vivi).

## Modifiche del 2026-12-24 (pomeriggio, decisioni di Eros)

- **Prezzi:** 4 piani (Free, Pro, Business, Enterprise) dalla tabella `plans`/`plan_prices`, interruttore Annuale/Mensile, valuta scelta dal visitatore tra quelle presenti, IVA esclusa. Pro e Business: «Scrivici per attivarlo». Enterprise: pagine senza limite, prezzo su richiesta, profilo preparato da noi in ufficio.
- **Menu in alto** come i siti di prodotto: tendine Prodotto, Per chi, Risorse con titolo e una riga di spiegazione (`mega-nav.tsx`); sul telefono gruppi a fisarmonica nella tendina.
- **Telefono come vero** (vale anche per le pagine dei clienti): nessuno scorrimento verticale, 6 righe se ci stanno, altrimenti 5 (mai meno di 3), calcolate nel browser (`PageScroller`, `rowsThatFit`); marchio sempre fisso sopra la barra; sul PC si sfoglia anche trascinando col mouse. Nella demo il tasto centrale del titolare apre un pannello d'esempio.
- **Titolo della home:** «Niente più carte NFC da comprare: basta stampare un QR.», con «Tutta la tua attività in un telefono» nel sottotitolo.

## Licenze gratuite (2026-12-24, sera)

Decisioni di Eros: contatore = pagine «fondatore» su un totale scelto in Admin (1.000 di partenza); dopo l'invio approva lui e manda il codice; avviso in Admin e per email; finestra a ogni visita.

- Finestra all'apertura con il logo, «DIGITAL TAP», il contatore vero e «RICHIEDI la tua licenza gratuita».
- Pagina `licence` in 5 lingue con il modulo (ragione sociale, indirizzo, paese, P.IVA, tipo di attività, pagine, referente, email, telefono e messaggio facoltativi, consenso, Turnstile).
- Admin → Licenze: approva con il numero di pagine (codice fondatore) o rifiuta; totale modificabile.
- Da fare online: chiave Resend e destinatario nelle variabili di Vercel per ricevere l'email.

## Menu «Per chi è» completo e Soluzioni su misura (2026-12-25)

Decisioni di Eros: una pagina per ogni categoria; pagina «Soluzioni su misura» nel sito DonkeyTap con 4 esempi.

- Pagine per tipo (`SectorPage`, testi `site.{tipo}Page`): Hotel e B&B (`/hotels`, esempio nuovo «Hotel Esempio» solo in quella pagina), Comuni ed enti (`/town-halls`), Aziende e negozi (`/businesses`), Persone e professionisti (`/professionals`); indirizzi tradotti in `routes.ts`.
- Soluzioni su misura (`/custom-software`, `src/components/site/pages/custom.tsx`), in Risorse: Donkey Lab (software house e marketing), prenota tavoli, prenotazioni dirette, CRM e gestionali, micro SaaS e marketing; pulsanti verso donkeylab.es e Contatti. Nessun numero o cliente inventato.
- Indirizzi inglesi riservati con la migrazione `…_sector_pages.sql`; il test `tests/db/site-slugs.test.ts` controlla che ogni pagina alla radice sia in `reserved_slugs`.
- Non c'è un modello «Hotel» nell'editor: si parte da Casa vacanza. Un modello vero va deciso a parte.
- Testi en, es, de, ru da far rileggere a un madrelingua, come le altre pagine.

## Fase 5 — visite, risultati e contatti (schema approvato da Eros il 2026-12-25)

Decisioni: statistiche nostre senza cookie (niente banner), nessun pixel pubblicitario per ora, messaggi in Admin e per email, quattro risultati (registrazioni, pagine pubblicate, richieste di licenza, messaggi).

- Visite contate da `SiteVisit` → `/api/v` → `site_visits`; provenienza in `src/lib/site/origin.ts`, solo in memoria del browser.
- Limite noto: senza cookie la provenienza vale per la visita in corso; dopo un ricaricamento o un altro giorno si riparte da quella nuova.
- Risultati in `site_conversions`; registrazione da `set_organization_origin` nel benvenuto, prima pubblicazione dal trigger su `profiles`.
- Modulo «Scrivici» nella pagina Contatti, Admin → Messaggi e Admin → Sito; migrazione `…_site_stats.sql`; test `tests/db/site-stats.rls.test.ts`, `tests/unit/site-origin.test.ts`, `tests/e2e/site-stats.spec.ts`.
- Testi nuovi in en, es, de, ru (modulo di contatto) da far rileggere con gli altri.

## Fase 6 — controlli (2026-12-25, sul ramo di lavoro)

| Controllo | Risultato |
| --- | --- |
| Velocità (Lighthouse, telefono simulato in locale) | Home da 61 a 80, Ristoranti da 65 a 83, Note legali 91; spostamenti della pagina (CLS) a 0. Fatto: caratteri precaricati solo in latino (gli altri alfabeti si scaricano quando servono), campo del nome senza Supabase nel browser (`/api/slug`), telefono d'esempio scaricato a parte (`demo-screen.tsx`) con lo sfondo subito dal server, riga della lingua fissa in basso, spazio tenuto per le note legali. Resta il tempo di avvio di React: si misura di nuovo online, su un telefono vero |
| Accessibilità (axe, WCAG 2.2 AA) | Prove fisse su tutte le pagine in 5 lingue a 360 px, in inglese e russo a 1280 px, menu aperti, modulo Contatti con errori, `/crea`, `/accedi`, `/entra`. Corretto il nome del tasto lingua (WCAG 2.5.3) |
| Link e indirizzi | Prova fissa: ogni pagina della sitemap risponde e nessun link interno è rotto. Vecchi indirizzi (`/prezzi`, `/p/nome`) a posto; aggiunto `/en` e `/en/…` → radice inglese |
| Verde unico | Editor e pagine dell'ospite `#00706b` (scuro `#2cc2b6`), email del codice, colore della web app. Le pagine dei titolari restano con i loro colori |
| Traduzioni | `docs/REVISIONE-TRADUZIONI.md`, sezione «Controllo della fase 6» |

## Fase E — richieste di Eros per la home (2026-12-25)

Esempi mandati da Eros: fila di reel di Tapni («Real people, real taps»), riquadro scuro «Tapni for Business», illustrazioni animate di Linktree («Personalize your link in bio»). Si prende l'idea, mai testi, immagini o impaginazione copiati.

| Richiesta | Come |
| --- | --- |
| Fila di reel tra «One page for every business» e «Why choose DonkeyTap»: brevi filmati verticali su esempi di funzioni | **Higgsfield** (account di Eros, chiave solo nel modulo sicuro); filmati leggeri, caricati solo quando entrano nello schermo, fermi con «meno movimento» |
| Prezzi: riquadro semplice con un'animazione che mostra le differenze tra i piani | In codice (CSS/SVG), niente Higgsfield |
| Strisce a X che ogni tanto si spostano e rimbalzano tipo glitch | In codice (CSS), mai con «meno movimento» |
| Home più viva, con più immagini e animazioni | Illustrazioni animate semplici e dirette, stile Linktree, in codice (SVG/CSS) |
| Foto realistiche, se servono | Higgsfield |

### Fatto in codice (2026-12-25, sul ramo di lavoro)

- Strisce a X con un piccolo «salto» glitch ogni 7–9 secondi (`site-glitch` in `site.css`), ferme con «meno movimento».
- Interruttore dei piani in home (`plan-switch.tsx`, scelta di Eros: «Interruttore piano»): Free, Pro e Business cambiano il telefono disegnato (marchio che sparisce, sfondo personalizzato, altre due sedi) e la lista delle funzioni; testi presi dai piani, chiave nuova `site.prices.compare`.
- Sezione «In movimento» (`live-scenes.tsx`, chiavi `site.sections.live` e `site.live`): Wi-Fi a un tocco, QR che cambia destinazione, filtro allergeni, Salva contatto. Solo CSS.

### Reel da generare con Higgsfield (proposta, da confermare con Eros)

Fila tra «Per chi è» e «Perché scegliere DonkeyTap». Video verticali 9:16, 6–8 secondi, senza voce, senza marchi di terzi, persone generate (non reali), una scritta breve tradotta dal sito sopra il video. Caricati solo quando entrano nello schermo, fermi con «meno movimento», con un'immagine ferma prima del caricamento.

| # | Tipo | Scena |
| --- | --- | --- |
| 1 | Ristorante | Cliente al tavolo inquadra il QR sul cartoncino, sul telefono si apre il menù |
| 2 | Casa vacanza | Ospite con la valigia inquadra il QR all'ingresso, si collega al Wi-Fi |
| 3 | Hotel | Ospite alla reception inquadra il QR, apre orari della colazione e servizi |
| 4 | Comune | Cittadino davanti alla bacheca del municipio inquadra il QR, apre uffici e orari |
| 5 | Professionista | Stretta di mano, l'altro inquadra il QR sul biglietto e salva il contatto |
| 6 | Azienda / negozio | Cliente in negozio inquadra il QR sulla vetrina, apre WhatsApp e recensioni |
| 7 | Titolare al lavoro | Il titolare cambia l'offerta del giorno dal telefono in pochi secondi |
| 8 | Funzione | Primo piano di uno schermo: tocco sull'icona Wi-Fi, «Password copiata» |

Serve l'account Higgsfield di Eros; la chiave si inserisce solo nel modulo sicuro, mai in chat. In alternativa Eros genera i video seguendo questa tabella e li manda.

### Confronto con digitalbusinesscard.com (2026-12-25)

- Loro: biglietto da visita di una persona (QR, link, Wallet Apple/Google, widget con app, lettore di biglietti con IA, raccolta contatti, CRM e Zapier, squadre, 25+ modelli); nessun piano gratuito trovato; Individual 6,99 $/mese, Business 4,99 $ a biglietto, pagando l'anno.
- Noi: telefono di un'attività (menù con allergeni, guida casa, Wi-Fi, codici col PIN, orari, modulo, vetrina), gratis per i primi 1.000, tutto dal browser.
- Richiesta di Eros: sito molto più visivo (immagini e animazioni su tutte le pagine, meno testo) e QR nel Wallet (Apple e Google). Contatori, voti e loghi di clienti solo quando saranno veri e con permesso.

### Home visiva, spazi pronti per Higgsfield (2026-12-25, scelte di Eros)

Immagini: prima foto vere (raccolta DonkeyTap da Freepik) e telefoni con le icone vere; da lunedì Higgsfield. Testo circa a metà. Parto dalla home, poi le altre pagine con lo stesso stile. Componenti in `src/components/site/visuals.tsx`.

| Spazio | Oggi | Con Higgsfield |
| --- | --- | --- |
| «Dal nome al QR», 3 scene (`SiteVisualSteps`) | nome che si scrive, telefono con icone, QR su un tavolo (foto `bistrot-giardino`) | clip brevi: chi scrive il nome, chi sceglie le icone, QR sul tavolo inquadrato |
| «Per chi è», 5 schede (`SitePhotoCards`, sul telefono si sfogliano di lato) | foto della raccolta e telefono con le icone tipiche e i loghi ufficiali | foto o clip per tipo: ristorante, casa vacanza, municipio, professionista, negozio |
| «Perché DonkeyTap», 3 scene (`SiteWhyVisual`) | niente download, stesso QR su tre stampati, Chiuso → Aperto | persone che inquadrano, titolare che aggiorna dal telefono |
| Filmato sotto i passi e accanto al telefono dell'esempio | riquadro «Filmato in arrivo» | reel verticali dell'elenco sopra |

- Loghi nei telefonini: solo i file di `public/brand` con fondo e misura di `link_services`.
- QR nel Wallet (scelta di Eros: per il titolare, account da creare): piano da proporre prima di scrivere codice; Apple Developer Program a pagamento, Google Wallet gratuito.

### «Per chi è» a righe sfalsate (2026-12-25)

- Richiesta di Eros: al posto delle schede una accanto all'altra, righe una sotto l'altra, sfalsate: testo (perché e come usarla) da un lato, telefono disegnato che gira da solo a ciclo, con i riquadri delle funzioni che escono in 3D; la riga dopo al contrario.
- Righe: Al posto di Linktree (→ Professionisti), Menù con allergeni (→ Ristoranti), Casa vacanza (→ Case vacanza), Salva e statistiche (→ Aziende); sotto, «Anche per» con le 5 pagine di «Per chi è».
- Codice: `src/components/site/spin-rows.tsx` (`SiteSpinRows`), stili `.site-spin*` in `src/app/site.css`, testi `site.spin.*` nelle 5 lingue. Solo CSS (nessuna libreria); con «meno movimento» il telefono resta fermo e girato. Test in `tests/e2e/home.spec.ts`.
- Con Higgsfield (lunedì) si potrà sostituire il telefono disegnato con un filmato vero, nello stesso spazio.

## Immagini e animazioni su tutte le pagine (2026-12-26)

Richiesta di Eros: le immagini non devono stare solo in home.

- **Pagine per attività** (`sector-page.tsx`, `sector-visuals.tsx`): le prime 3 funzioni sono righe sfalsate col telefono che gira (`SiteZigzag`, `SpinStage` da `spin-rows.tsx`), con i riquadri propri di quella funzione. Le altre 3 sono in una fila di icone (`site-icon-strip`). I passi sono illustrati (`SiteVisualSteps`, solo titoli). Circa metà del testo in meno. Le domande restano complete.
- **Prezzi**: telefono con Free, Pro (senza marchio, sfondo personalizzato) e Business (più pagine).
- **Generatore QR**: la sezione «QR che puoi cambiare» è una riga col cartoncino QR e il telefono.
- **Domande, Contatti**: telefono nell'intestazione.
- **Su misura**: finestra di un software disegnata, con un telefono davanti.
- **Licenza**: anello del contatore delle licenze (numeri veri, nessun anello senza numeri).
- **Dove**: tutto in `page-visuals.tsx`, gli stili in fondo a `site.css`. Le animazioni si fermano con «riduci movimento».
- **Foto**: per Hotel e Aziende si usano per ora foto di città dalla raccolta, da sostituire con Higgsfield.
- **Testi più lunghi (2026-12-26, richiesta di Eros)**: ogni riga col telefono ha 2–3 frasi (`features.{chiave}.text`, `spin.items.{chiave}.text`) e 3 punti con ✓ (`.points.a/b/c`, classe `site-spin-points`). Tornano le frasi sotto i passi. Le intestazioni di Prezzi, Domande e Contatti sono più ricche. Tutto in 5 lingue, da far rileggere a un madrelingua insieme al resto.
- **Donkey Lab nel menu principale (2026-12-26, Eros)**: fuori dalla tendina Risorse, accanto a Prezzi, con ↗ e in una scheda nuova (`topLinks` in `shell.tsx`, `links[].external` in `mega-nav.tsx`); nel menu del telefono sotto Prezzi. Tra 64 e 72rem le voci si stringono e «Crea gratis» usa la versione corta, così ci stanno anche tedesco e russo.
