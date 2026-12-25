# DonkeyTap: specifiche per Claude Code

2026-12-01 · EROS

## Obiettivo e principi

DonkeyTap è un servizio che apre, da un QR, il "telefono" di un'attività, di una casa, di un Comune o di una persona: icone scelte dal titolare, senza installare nulla. La prima versione è una web app.

Principi vincolanti. Se una scelta tecnica li contraddice, Claude Code deve fermarsi e chiedere.

1. **Servizio, non carta.** Non si vendono carte NFC. Il valore è far lavorare meglio l'attività e ridurre i costi di altri strumenti, e il titolare deve poterlo vedere nei numeri.
2. **Nessun download obbligatorio.** Chi scansiona vede tutto nel browser. Account e app servono solo a chi vuole salvare i contatti.
3. **Decide il titolare** quali icone e informazioni mostrare.
4. **Il QR non cambia e non si spegne.** Il contenuto si modifica, il codice stampato resta valido anche nel piano gratuito.
5. **Semplice da attivare:** una pagina pubblicata dal telefono in meno di 10 minuti (obiettivo da misurare).
6. **Un solo sistema** per tutti i tipi di profilo, con moduli attivabili.

**Come usare il documento:** esportarlo in Markdown, salvarlo come `docs/SPEC.md` nel progetto e far lavorare Claude Code una tappa alla volta. Il nome è deciso: logo DONKEY LAB / Digital Tap, dominio donkeytap.com. Le voci marcate *(proposta)* non sono ancora state confermate da Eros.

## Utenti e percorsi

Un account può gestire più profili; ogni profilo ha un tipo, una o più schermate pubbliche e i relativi QR. Chi ha più sedi (case, ristoranti) ha un profilo per sede e, se vuole, una **vetrina** che le raccoglie tutte (G1, decisione di Eros del 2026-12-18).

| Ruolo | Cosa può fare | Account |
| --- | --- | --- |
| Visitatore | Scansiona, consulta, chiama, apre i link | No |
| Utente registrato | Salva profili nella rubrica; crea il profilo personale | Sì |
| Titolare | Crea e modifica i propri profili, QR, moduli, statistiche | Sì |
| Collaboratore | Modifica i contenuti di un profilo, senza gestire pagamenti | Sì |
| Segnalatore | Ha un codice; vede le attività portate e il compenso | Sì |
| Agente | Come sopra, più creazione di bozze per i clienti e provvigioni ricorrenti | Sì, attivato dall'admin |
| Admin | Verifica profili, gestisce piani, codici, provvigioni, abusi | Sì, con doppio fattore |

**Percorso del visitatore**

1. Scansiona il QR con la fotocamera.
2. Si apre la schermata del profilo nel browser, nella sua lingua se disponibile.
3. Tocca un'icona: menù, chiamata, Instagram, Wi-Fi.
4. Se vuole, tocca **Salva**. Senza account scarica solo il contatto nella rubrica del telefono. Per salvare tutto (la schermata aggiornata, la vetrina con tutte le case, la prenotazione in un secondo momento) aggiunge DonkeyTap alla schermata Home e si registra: già in Fase 1 (U1, decisione di Eros del 2026-12-18).

**Percorso del titolare**

1. Si registra (o riscatta una bozza preparata da un agente).
2. Sceglie il tipo di profilo e parte da un modello.
3. Inserisce i dati, ordina le icone, vede l'anteprima.
4. Pubblica e scarica il QR in PNG, SVG e PDF stampabile.

**Bozze regalo:** per la campagna porta a porta, agente o admin preparano la pagina e un codice di riscatto. La bozza resta privata finché il titolare non la accetta.

## Front-end: la schermata come un telefono

L'idea grafica centrale: chi scansiona ha l'impressione di aprire il telefono dell'altra persona. Il disegno è ispirato alla schermata di uno smartphone ma originale: niente icone, font esclusivi, cornici o marchi Apple.

**Struttura della schermata, dall'alto**

1. Intestazione: sfondo scelto dal titolare, foto o logo, nome, una riga di descrizione, stato facoltativo (aperto / chiuso).
2. Widget facoltativo a tutta larghezza: avviso, menù del giorno, concorso in corso, prossimo ritiro rifiuti.
3. Griglia di icone: 4 colonne su telefono, nome sotto ogni icona, più pagine con scorrimento se superano lo spazio.
4. Barra fissa in basso con al massimo 4 azioni: Chiama, WhatsApp, Salva, Condividi.

**Tipi di icona**

| Tipo | Al tocco |
| --- | --- |
| Link esterno (Instagram, Facebook, TheFork, sito) | Apre il servizio |
| Contatto (telefono, WhatsApp, email, mappa) | Azione del telefono |
| Contenuto interno (menù, guida, calendario, orari) | Si apre un pannello dentro la schermata, con tasto indietro |
| File (PDF, brochure) | Visualizzatore o scaricamento |
| Wi-Fi | Nome rete, password con tasto copia e QR di connessione |
| Modulo (richiesta, prenotazione, iscrizione, domande del titolare) | Modulo breve nella scheda; le richieste arrivano al titolare (editor, email, pallino). Gratis per tutti (Eros, 2026-12-25) |

**Comportamento richiesto**

- Progettare prima per uno schermo largo 360 px; su computer la schermata resta centrata a larghezza telefono.
- Animazione breve di apertura delle icone, disattivata se l'utente chiede meno movimento.
- Temi chiaro e scuro; il sistema corregge i colori del titolare se il testo diventa illeggibile.
- Aree toccabili di almeno 44 px, testi alternativi, uso possibile con lettore di schermo.
- Loghi di terzi secondo le rispettive linee guida; il titolare può caricare icone proprie.
- Stati da disegnare: caricamento, profilo vuoto, sospeso, non trovato, connessione assente.

**Editor del titolare:** usabile dal telefono, con anteprima dal vivo, riordino per trascinamento, interruttore mostra/nascondi per ogni icona, modelli pronti per ristorante, casa, Comune, persona e azienda.

**Lingue ****al lancio** (decise): spagnolo, inglese, italiano, tedesco, russo. Interfaccia tradotta; i contenuti si inseriscono per lingua, con una lingua predefinita come ripiego. Eventuali traduzioni automatiche vanno approvate dal titolare, e gli allergeni non si traducono in automatico. Il russo usa l'alfabeto cirillico: font e impaginazione vanno provati fin da T1.

## Fasi di sviluppo

La Fase 1 serve a mettere QR veri nei ristoranti e nelle case di Tenerife Sud; pagamenti, concorsi e un'eventuale app negli store vengono dopo *(suddivisione proposta)*.

| Fase | Incluso | Escluso |
| --- | --- | --- |
| **1. Web per i primi clienti** | Account titolare, editor, schermata a icone, QR permanente, vetrina per chi ha più sedi, menù, guida casa, chiamata e WhatsApp, salva contatto (file vCard), account utente e rubrica nella web app installabile (anticipati dalla Fase 2, decisione di Eros del 2026-12-18), 5 lingue, statistiche base, bozze regalo, codice di chi segnala, pannello admin | Pagamenti, concorsi |
| **2. Ricavi** | Invito a salvare con filmato, calendari da aggiungere al proprio, eventi e volantini programmati, profilo personale, abbonamenti ai plugin, richieste di prenotazione, menù del giorno, concorsi foto, area segnalatori e agenti, pagina Comune, personalizzazione col marchio | App negli store |
| **3. Aziende e app negli store (da valutare)** | Offerte e brochure con gestionale leggero; app iOS e Android con notifiche solo se i numeri della Fase 2 lo giustificano | Pagamenti degli ordini e consegne: fuori progetto |

In Fase 1 e 2 chi vuole salvare non scarica un'app dagli store: usa la rubrica del telefono o, con un account, la web app aggiunta alla schermata Home. Un'app negli store si realizza solo se i numeri lo giustificano.

I Comuni hanno un percorso commerciale più lungo. Se un Comune accetta prima, la sua pagina si può anticipare perché usa gli stessi blocchi.

### Web app installabile (W1 e W2 anticipati in T5.5, decisione di Eros del 2026-12-21)

Si aggiunge dal sito alla schermata Home con la propria icona, senza passare dagli store.

| Codice | Fase | Requisito |
| --- | --- | --- |
| W1 | 1 | Android: tasto **Installa** nella pagina, dove il browser lo consente |
| W2 | 1 | iPhone: un tasto non può installare da solo; mostrare i passaggi Condividi, poi Aggiungi alla schermata Home |
| W3 | 2 | Notifiche web facoltative, chieste solo dopo un tocco dell'utente |
| W4 | 2 | Misurare quanti salvano, quanti installano e quanti attivano avvisi |

Su iPhone le notifiche web richiedono iOS 16.4 o successivo e la [web app aggiunta alla Home](https://webkit.org/?p=13878)*. Distribuire un file Android dal sito è possibile ma chiede all'utente di autorizzare l'installazione da fonti esterne: non è proposto. Prima della Fase 3 si decide, con i numeri di W4, se serve un'app negli store.

## Moduli

Ogni requisito ha un codice e la fase, così Claude Code può citarlo nel lavoro e nei test.

### Ristoranti e bar

| Codice | Fase | Requisito |
| --- | --- | --- |
| R1 | 1 | Menù a sezioni: nome, descrizione, prezzo, foto, disponibile sì/no, per lingua; 4 stili a scelta del titolare (classico elegante, icone per categoria, schede con foto, griglia di foto), disegno della categoria al posto della foto mancante, menù pronti per tipo di locale e link a un menù già online (decisioni di Eros del 2026-12-25) |
| R2 | 1 | Per ogni piatto, i 14 allergeni del Reg. UE 1169/2011; in alternativa caricamento del menù in PDF |
| R3 | 1 | Prenota e Asporto aprono la telefonata o WhatsApp; nessun pagamento, nessun rider |
| R4 | 1 | Instagram accanto al menù, come link |
| R5 | 1 | Contatore per giorno di scansioni, aperture del menù, tocchi su Chiama, WhatsApp e prenotazione; dalla Fase 2 anche le richieste ricevute. Il conteggio parte con il T3, insieme ai primi QR stampati; la dashboard arriva con il T6 (decisione di Eros del 2026-12-21) |
| R6 | 2 | Menù del giorno modificabile in un minuto, con scadenza automatica (plugin) |
| R7 | 2 | Richiesta di prenotazione con data, ora, persone; il locale accetta o rifiuta (plugin) |
| R8 | 2 | Concorso foto: caricamento nella pagina, consenso all'uso, moderazione, regolamento, vincitore e buono con codice monouso |

Un tocco su Chiama non prova che la telefonata sia avvenuta: il contatore lo deve chiamare "tocchi". Mostrare le foto di Instagram dentro la pagina richiede l'accesso alle API di Meta: non è in programma nella Fase 1; in Fase 2 solo se i clienti lo chiedono (L11).

### Case vacanza

| Codice | Fase | Requisito |
| --- | --- | --- |
| C1 | 1 | Guida: Wi-Fi, arrivo e partenza, regole, elettrodomestici, emergenze, consigli |
| C2 | 1 | **Una sola schermata per casa** (decisione di Eros del 2026-12-18: le due versioni Piattaforme e Ospiti diretti non servono, il proprietario decide dove far prenotare). Nella casa due QR: quello **generico** del titolare (la vetrina, G1, uguale in tutte le sue case) e quello **Wi-Fi** della casa, che passa sempre da DonkeyTap e apre la schermata di quella casa sul pannello Wi-Fi, con la guida a un tocco. Nessun QR "Prenota": l'ospite prenota più tardi dalla rubrica |
| C3 | 1 | Cosa mostrare, "Prenota" compreso, lo decide il proprietario, come per qualsiasi icona, senza blocchi né avvisi nell'editor: la responsabilità verso le piattaforme è scritta una volta sola nel contratto che ogni titolare firma alla registrazione, anche gratuita, e che copre tutte le funzioni, anche se poi cambia attività (decisioni di Eros, 2026-12-18). L'etichetta è "Prenota". Nessuna richiesta di dati per il proprietario; Salva scarica solo il contatto. La registrazione a DonkeyTap per i servizi dell'ospite è ammessa in tutte le schermate; i dati dell'ospite non vanno al proprietario |
| C4 | 1 | Wi-Fi e codici di accesso protetti da PIN facoltativo, non indicizzati, mai copiati nella rubrica |
| C5 | 2 | Richiesta di prenotazione diretta (plugin); dove mostrarla lo decide il proprietario (C3) |
| C6 | 2 | Gestione di molti alloggi per le agenzie: duplica, modifica in blocco |
| C7 | 2 | Consigli su locali del circuito, con dichiarazione visibile se c'è un compenso |

| G1 | 1 | **Vetrina** del titolare con più sedi: un profilo con logo, sito e contatti e un'icona per ogni sua casa o ristorante; ha il QR generico. Ogni sede resta un profilo con dati, Wi-Fi e statistiche propri. Chi la salva nella rubrica ritrova tutte le sedi e prenota da lì |

C2, C3 e C7 tengono conto delle [regole Airbnb](https://www.airbnb.com/help/article/4169) valide per le prenotazioni dal 20 novembre 2026. La pagina ufficiale non parla di QR né di prenotazione diretta. La Off-Platform Policy di Airbnb vieta all'host di incoraggiare pagamenti fuori piattaforma anche per prenotazioni future o ripetute: per questo il modello della casa parte senza invito a prenotare; se il proprietario lo aggiunge, ne risponde lui secondo il contratto (C3).

### Comuni, privati, aziende

| Codice | Fase | Requisito |
| --- | --- | --- |
| U1 | 1 | Rubrica (anticipata in Fase 1, decisione di Eros del 2026-12-18): il profilo salvato si presenta come contatto e apre la sua schermata aggiornata; si rimuove in un tocco |
| M1 | 2 | Pagina con numeri utili, uffici e orari, avvisi, calendario rifiuti per zona |
| M2 | 2 | Profilo Comune pubblicabile solo dopo verifica dell'admin; gratuito |
| M3 | 2 | Lettera alle famiglie: PDF stampabile con QR |
| P1 | 2 | Profilo personale con contatti e social; più schermate, ognuna col suo QR, per scegliere cosa condividere |
| A1 | 3 | Brochure e offerte via QR, con elenco delle richieste ricevute e stato di ciascuna |

### Calendari e promemoria

L'utente aggiunge al proprio calendario quello pubblicato dal profilo e sceglie se ricevere avvisi, senza app, account o dati personali richiesti.

| Codice | Fase | Requisito |
| --- | --- | --- |
| K1 | 2 | Il titolare crea calendari (rifiuti per zona, eventi, serate, concorsi) con date singole o ricorrenti ed eccezioni |
| K2 | 2 | **Aggiungi al mio calendario**: abbonamento a un indirizzo .ics che si aggiorna |
| K3 | 2 | iPhone: aprire l'abbonamento e spiegare come attivare gli avvisi |
| K4 | 2 | Android con Google Calendar: offrire i singoli eventi ricorrenti da aggiungere, avvisando che la copia non si aggiorna; da provare su telefoni veri |
| K5 | 2 | Avvisi urgenti sempre visibili nella pagina: il calendario può aggiornarsi in ritardo |

- iPhone permette di [aggiungere un calendario in abbonamento](https://support.apple.com/en-gb/ht202361) dall'app Calendario. Secondo una [guida per iOS 15](https://www.techrepublic.com/article/how-to-subscribe-to-and-manage-public-calendars-in-ios-15/)* gli avvisi del calendario sottoscritto sono rimossi per impostazione: verificare sulla versione attuale.
- Google richiede [un computer per sottoscrivere un nuovo calendario](https://support.google.com/calendar/answer/37100?)*, non l'app sul telefono, e l'aggiornamento può richiedere **[da 3 a 24 ore](https://confluence.atlassian.com/display/TEAMCALCLOUD/Subscribe+to+Team+Calendars+from+Google+Calendar)*.
- Il promemoria è quello scelto dall'utente: non promettere che suoni da solo.
- L'asterisco indica una fonte letta solo come estratto di ricerca.

### Invito a salvare

| Codice | Fase | Requisito |
| --- | --- | --- |
| V1 | 2 | Sotto **Salva**, un link "Perché salvarlo?" con filmato di 5–10 secondi, avviato al tocco e caricato dopo la pagina |
| V2 | 2 | Testo personalizzabile dal titolare; il filmato promette solo funzioni disponibili su quel telefono |
| V3 | 2 | Si chiude e non blocca contenuti |

### Eventi e volantini

Il QR stampato su un autobus, un manifesto o un volantino resta lo stesso: il locale aggiorna ciò che apre.

| Codice | Fase | Requisito |
| --- | --- | --- |
| E1 | 2 | Caricare più volantini (immagine o PDF) ed eventi, con data e ora di inizio e fine per la pubblicazione |
| E2 | 2 | La pagina mostra da sola il volantino valido in quel momento (ora delle Canarie predefinita) e i prossimi eventi; se non ce n'è uno valido, un messaggio e la schermata del locale |
| E3 | 2 | Un QR per ogni campagna, che apre direttamente gli eventi, con conteggio separato delle scansioni |
| E4 | 2 | Aggiungi l'evento al mio calendario (vedi K2 e K4) |
| E5 | 2 | File di stampa con indirizzo breve leggibile; la dimensione del QR va provata alla distanza reale prima di stampare |

Già in Fase 1 il locale può caricare un volantino come icona File e sostituirlo a mano. Se la funzione sia inclusa o a pagamento è da decidere.

### Modalità titolare (T6.1)

Decisione di Eros del 2026-12-22: chi apre la propria schermata pubblica da collegato (titolare o collaboratore dell'organizzazione) vede al centro della barra un tasto in più con il logo della pagina. Il tasto apre il pannello con «Per iniziare» (cose da completare, con la barra a segmenti), i numeri degli ultimi 7 giorni e le scorciatoie Modifica, Icone, Statistiche, QR e Le mie pagine. I visitatori vedono la barra di sempre, con al massimo 4 azioni. Nell'editor ogni icona ha l'interruttore per mostrarla o nasconderla. La scelta dei link da un catalogo a griglia con ricerca resta nel T7.

### Passaggio da Linktree

Decisione di Eros del 2026-12-21: chi usa Linktree (per esempio un influencer che scopre DonkeyTap in un ristorante) deve trovare le stesse funzioni e poter cambiare senza perdere niente. Le funzioni base sono gratuite, quelle avanzate nel Pro; quali siano gratuite resta un dato modificabile dall'admin (`modules`). Prima di iniziare T7 si ricontrolla l'elenco delle funzioni di Linktree sul suo sito.

Già coperte: link e icone dei servizi, temi e sfondi, togliere il marchio (`no_branding`), QR (T3), collaboratori (T2), statistiche (R5), pagina protetta (PIN). L'icona Modulo (richiesta, prenotazione, iscrizione, domande del titolare) è fatta dopo il T7, gratis per tutti (`docs/PIANO-MODULO.md`, decisioni di Eros del 2026-12-25).

| Codice | Fase | Piano | Requisito |
| --- | --- | --- | --- |
| L1 | 1 (T7) | Gratis | Cartelle e titoli: gruppi di icone che si aprono come le cartelle del telefono |
| L2 | 1 (T7) | Gratis | Icone in evidenza (più grandi o con un'animazione, ferma se l'utente chiede meno movimento) |
| L3 | 1 (T7) | Gratis | Contenuti incorporati: video e musica (YouTube, Spotify, SoundCloud, TikTok) e prenotazioni (Calendly e simili); si caricano solo al tocco, così la pagina resta veloce e nessun servizio esterno mette cookie prima |
| L4 | 1 (T7) | Gratis | Avviso per contenuti sensibili o età minima prima di aprire la pagina o un'icona; codice su una sola icona (decisione di Eros del 2026-12-25) |
| L5 | 1 (T7) | Pro | Icone programmate: si accendono e si spengono da sole a una data e ora (fuso dell'organizzazione) |
| L6 | 1 (dopo il T7) | Pro | Dominio personale (es. `link.nome.com`) che apre la schermata del profilo |
| L7 | 1 (dopo il T7) | Pro | Pixel di Meta e Google Analytics: solo se il titolare li attiva, con il banner del consenso sulla sua pagina; le statistiche DonkeyTap restano senza cookie |
| L8 | 2 | Pro | Vendite: prodotti digitali, mance e richieste di pagamento (Stripe) |
| L9 | 2 | Pro | Negozio: prodotti propri, collegamento a Shopify, prodotti affiliati |
| L10 | 2 | Pro | Collegamento del modulo iscrizione a servizi newsletter (Mailchimp, Klaviyo e simili) |
| L11 | 2 | Pro | Foto di Instagram e TikTok dentro la pagina, solo se i clienti le chiedono (API di Meta) |
| L12 | 1 (T7) | Gratis | Importa da Linktree: dal link pubblico della pagina Linktree il titolare vede le icone proposte, sceglie e conferma (confermata da Eros il 2026-12-25) |

## Piani, plugin e referral

Prezzi, percentuali e funzioni incluse devono essere dati modificabili dall'admin, mai valori scritti nel codice.

| Livello | Prezzo | Contenuto |
| --- | --- | --- |
| Aperto | 0 €, senza scadenza (deciso) | Schermata, QR, menù o guida, statistiche base |
| Fondatore | 0 € | Marcatore per i primi 1.000 clienti tra ristoranti e case di Tenerife Sud: livello Aperto garantito gratis per sempre |
| Pro | Un solo prezzo al mese, da definire (decisione di Eros del 2026-12-18) | Tutte le funzioni a pagamento (moduli), compresi R6, R7, C5 e la rimozione della scritta DonkeyTap |
| Più sedi | A consuntivo, cliente per cliente | Per chi ha più case o ristoranti; l'admin accende i moduli come regalo o a prezzo concordato |
| Personalizzazione | Da definire | Nome, colori, icona e dominio del cliente; scritta DonkeyTap rimossa |
| Aziende | Da definire | A1 e gestionale leggero |

- La personalizzazione vale sul web: ogni cliente ha icona e nome propri quando la pagina viene aggiunta alla Home. Non si pubblicano app separate dei clienti dall'account DonkeyTap ([regola Apple 4.2.6](https://developer.apple.com/appstore/resources/approval/guidelines.html)).
- Se un abbonamento scade, il plugin si disattiva, i dati restano e il QR continua a funzionare.
- Abbonamenti venduti dal web. Nell'app nativa le regole sugli acquisti vanno verificate prima di mostrare prezzi o link di pagamento.
- Imposte (IGIC o IVA secondo il cliente) da definire col consulente prima di attivare i pagamenti.

**Referral, un solo livello**

| Figura | Compenso | Regole |
| --- | --- | --- |
| Segnalatore | Una tantum: 10% dei pagamenti del cliente nei primi 12 mesi (deciso) | Saldato in una volta a fine anno, solo sugli importi incassati |
| Agente | 10% ricorrente | Contratto firmato; matura a ogni pagamento incassato finché il contratto lo prevede |

- L'attribuzione si registra dalla Fase 1, anche se il cliente è gratuito, tramite codice o link; resta al primo codice valido.
- La persona sceglie il percorso; il passaggio da segnalatore ad agente vale per i clienti successivi *(proposta)*.
- Rimborsi e storni annullano la provvigione. Il pagamento ai collaboratori avviene fuori dal sistema, da un riepilogo mensile esportabile.
- Il 10% del solo primo mese di un plugin da 5 € sono 0,50 €: troppo poco per motivare un segnalatore, da qui la base annuale.

## Back-end e architettura

Un'unica applicazione web con database gestito: più semplice da costruire e mantenere per una persona con strumenti AI rispetto ai microservizi del preventivo SMG *(scelte proposte)*.

| Parte | Scelta |
| --- | --- |
| Web e API | Next.js con TypeScript, versione stabile corrente |
| Stile | Tailwind CSS con variabili per i temi dei profili |
| Database, accessi, file | Supabase: PostgreSQL, Auth, Storage, regole per riga; regione UE |
| Pagamenti (Fase 2) | Stripe Billing con webhook |
| Hosting | Vercel |
| Test | Vitest per la logica, Playwright per i percorsi |
| App negli store (Fase 3, se confermata) | Expo / React Native sullo stesso back-end |

- [Supabase](https://supabase.com/pricing) ha un piano gratuito che sospende i progetti dopo una settimana di inattività e non include backup automatici: va bene per sviluppare. Per i clienti veri si propone il piano Pro, da 25 USD al mese, con backup giornalieri conservati 7 giorni.
- [Vercel Pro](https://vercel.com/pricing) costa 20 USD al mese, imposte escluse. Controllare nelle condizioni se il piano gratuito ammette l'uso commerciale.

**Tabelle principali**

| Tabella | Campi essenziali |
| --- | --- |
| `users` | email, lingua, ruoli |
| `organizations` | nome, paese, fuso orario, valuta, dati di fatturazione |
| `organization_members` | organizzazione, utente, ruolo |
| `profiles` | organizzazione, tipo, categoria, slug, stato (bozza, pubblicato, sospeso), tema, lingua predefinita, verificato, fondatore |
| `profile_members` | profilo, utente, ruolo |
| `screens` | profilo (una sola per profilo, C2), nome, PIN cifrato |
| `tiles` | schermata, tipo, etichette per lingua, icona, configurazione, ordine, visibile |
| `qr_codes` | codice casuale permanente, schermata e pannello di destinazione, nome campagna, attivo |
| `menus`, `menu_sections`, `menu_items` | testi per lingua, prezzo, allergeni, disponibilità |
| `guide_sections` | schermata, contenuto, protetto |
| `events` | solo statistiche d'uso: profilo, QR, tipo, data; senza dati identificativi |
| `claim_codes` | bozza, creatore, scadenza, riscattato da |
| `referrers`, `referrals`, `commissions` | codice, tipo, percentuale, attribuzione, importo, stato |
| `plans`, `subscriptions`, `entitlements` | prezzo, stato, funzioni attive per profilo |
| `saved_profiles` (F2) | utente, profilo, schermata, data, consenso al contatto |
| `booking_requests`, `contests`, `contest_entries` (F2) | dati minimi, stato, consensi, scadenza di cancellazione |
| `notices` (F2) | profilo, zona, testo per lingua, validità |
| `calendars`, `calendar_events` (F2) | eventi dei profili: zona, codice del feed, titoli per lingua, data, ricorrenza, eccezioni |
| `flyers` (F2) | profilo, file, testo alternativo, inizio e fine pubblicazione |
| `offers`, `leads` (F3) | profilo, documento, richiesta, origine (QR, venditore), stato, consenso |
| `consents`, `audit_log` | chi, cosa, quando, versione del testo |

**Rotte**

| Rotta | Uso |
| --- | --- |
| `/q/{code}` | Indirizzo stampato nel QR: registra la scansione e apre la schermata collegata |
| `/p/{slug}` | Schermata pubblica predefinita |
| `/cal/{code}.ics` | Calendario in abbonamento (F2) |
| `/claim/{code}` | Riscatto di una bozza |
| `/app` | Editor, QR, statistiche |
| `/partner` | Area segnalatori e agenti (F2) |
| `/admin` | Verifiche, piani, codici, abusi |
| `/api/...` | Azioni del server e webhook, sempre con controllo dei permessi |

Il dominio scritto nei QR va acquistato e fissato prima della prima stampa.

## Sicurezza, privacy e qualità

Questi requisiti valgono in ogni tappa; i testi legali vanno rivisti da un professionista prima del lancio.

- **Permessi nel database:** ogni titolare legge e scrive solo i propri dati; test automatici che lo dimostrano con due account diversi.
- **Segreti:** chiavi solo in variabili d'ambiente, mai nel repository o nel browser.
- **Abusi:** limite di richieste su accesso, PIN, moduli e caricamenti; controllo di tipo e peso dei file; ammessi solo link `https`, `tel`, `mailto` e simili.
- **Imitazioni:** Comuni e marchi richiedono verifica; ogni pagina ha un tasto per segnalare.
- **Statistiche:** aggregate e senza cookie di profilazione; nessun indirizzo IP conservato in `events`. Unica eccezione: i pixel di terzi (L7), solo sulla pagina del titolare che li attiva e dopo il consenso del visitatore.
- **Chi salva un profilo:** il titolare vede nome o contatto solo se l'utente lo autorizza in modo esplicito, con revoca possibile.
- **Comunicazioni commerciali:** consenso separato, non preselezionato, disiscrizione in ogni messaggio.
- **Diritti sui dati:** esportazione e cancellazione dell'account dall'interno del prodotto; cancellazione programmata di richieste e partecipazioni vecchie.
- **Concorsi:** regolamento pubblicato e verifica legale e fiscale in Spagna prima del primo premio.
- **Velocità** *(obiettivo)*: schermata pubblica utilizzabile entro 2 secondi su rete mobile 4G; immagini ridimensionate in automatico.
- **Accessibilità:** riferimento WCAG 2.2 livello AA.
- **Continuità:** backup, prova di ripristino prima del lancio, registro degli errori e avviso se `/q/` non risponde.
- **App negli store (Fase 3):** deve offrire più di un sito reimpacchettato (rubrica, scanner, notifiche), consultazione senza obbligo di account e cancellazione dell'account nell'app.

## Piano di lavoro per Claude Code

La Fase 1 è divisa in nove tappe; si passa alla successiva solo quando i test della precedente sono verdi ed Eros l'ha provata dal telefono.

| Tappa | Contenuto | Fatta quando |
| --- | --- | --- |
| T0 | Progetto, ambiente, database, test, pubblicazione di prova | Un indirizzo di prova è online e i test girano con un comando |
| T1 | Schermata pubblica con dati di esempio, temi, 5 modelli | Su un telefono a 360 px non c'è scorrimento orizzontale della pagina, anche con testi in russo |
| T2 | Accesso, profili, editor, permessi | Un secondo account non può leggere bozze né modificare i dati del primo |
| T3 | QR permanente e download | Cambiata la destinazione, il QR già stampato apre quella nuova |
| T4 | Menù (R1–R4) e 5 lingue | Un locale reale carica il menù e lo consulta in due lingue |
| T5 | Guida casa (C1–C4), vetrina (G1), QR Wi-Fi e salva contatto | Il QR Wi-Fi apre la casa giusta sul pannello Wi-Fi; il file contatto non contiene codici |
| T5.5 | Account utente, rubrica (U1) e web app installabile *(posizione proposta)* | Un ospite si registra dal browser, salva la vetrina e la ritrova dalla schermata Home |
| T6 | Statistiche (R5), bozze regalo, codici referral, admin, privacy | Una bozza viene riscattata col codice di un agente e l'attribuzione resta registrata |
| T7 | Passaggio da Linktree (L1–L5 e L12; L6 e L7 dopo, decisione di Eros del 2026-12-25) | Una pagina d'esempio DonkeyTap usa tutte le funzioni nuove e funziona dal telefono e da computer (decisione di Eros del 2026-12-25: si prende spunto da Linktree, non si rifà una pagina Linktree) |

**Collaudo sul campo:** dopo T6, 5 ristoranti e 5 case usano il servizio per due settimane prima della campagna *(proposta)*. Si misurano minuti di attivazione, scansioni e richieste di aiuto.

**Primo messaggio da incollare in Claude Code**

```
Leggi docs/SPEC.md per intero. Costruiamo DonkeyTap una tappa alla volta,
partendo da T0. Non scrivere ancora codice.
1. Riassumi in poche righe cosa hai capito.
2. Elenca contraddizioni, rischi e domande che bloccano T0-T2.
3. Proponi la struttura del progetto e un CLAUDE.md con regole e comandi.
Rispetta i principi della specifica. Le voci marcate "proposta" e quelle
in "Decisioni aperte" vanno confermate con me prima di implementarle.
Ogni tappa si chiude con test automatici e istruzioni per provarla dal telefono.
Non usare chiavi di produzione e non pubblicare dati di clienti reali
senza il mio consenso.
```

## Infrastruttura e acquisti

Serve un solo dominio principale, con sottodomini illimitati per i profili, e un servizio cloud, non un hosting tradizionale. In produzione la spesa fissa parte da circa 45 USD al mese più i domini.

### Nome e dominio

Proposta: logo con **DONKEY LAB** sopra e **Digital Tap** sotto, come gli altri marchi della famiglia, e dominio `donkeytap.com`, che unisce le due parole.

| Dominio | Stato al 1 dicembre 2026 | Rinnovo annuo indicativo |
| --- | --- | --- |
| **donkeytap.com** (scelto, principale) | Probabilmente libero | Circa 11 USD |
| **donkeytap.ch** (scelto, mercato svizzero) | Il registro non ha restituito dati: probabilmente libero | Da chiedere al registrar |
| donkeytap.it, .es, .uk (dopo, reindirizzati al .com) | Non verificati | Da chiedere al registrar |
| donkeytap.app, digitaltap.app | Probabilmente liberi | Circa 15 USD |
| getdtap.com, mydtap.com, dtapapp.com | Il registro non ha restituito dati: probabilmente liberi | Circa 11 USD |
| dtap.com | [Registrato dal 2002](https://rdap.verisign.com/com/v1/domain/dtap.com), scade nel 2030 | — |
| dtap.app | [Registrato dal 2022](https://pubapi.registry.google/rdap/domain/dtap.app) | — |
| dtap.net | [Registrato a febbraio 2026](https://rdap.verisign.com/net/v1/domain/dtap.net) | — |
| dtap.io, dtap.co, dtap.me, dtap.eu | Non verificabili da qui | .io circa 52 USD, .co 31, .me 17 |
| digitaltap.com | [Registrato dal 2009](https://rdap.verisign.com/com/v1/domain/digitaltap.com), scade a marzo 2027 | — |
| donkeylab.com | Di terzi, in vendita a 7.000–8.000 USD secondo Eros: rimandato | — |

Donkey Lab usa donkeylab.es e aggiunge donkeylab.it e donkeylab.ch; la società svizzera apre a gennaio 2027.

**Regole per .com e .ch** *(proposta)*

- Entrambi i domini servono la stessa web app; il paese del profilo decide quale dominio stampare nel suo QR: `donkeytap.ch/q/...` per i clienti svizzeri, `donkeytap.com/q/...` per tutti gli altri.
- Ogni dominio usato in un QR stampato va rinnovato per sempre: impostare il rinnovo automatico.
- In Svizzera prezzi in CHF e fatture della società svizzera; imposte da definire col consulente.
- .it, .es e .uk servono solo a proteggere il nome e reindirizzano al .com: non vanno mai stampati nei QR.

Prezzi di rinnovo di Porkbun e Dynadot rilevati il 20 ottobre 2026 da [CostGoat](https://costgoat.com/compare/domains); per il .com il prezzo all'ingrosso è salito a novembre 2026. "Probabilmente libero" va confermato al momento dell'acquisto.

- **DTAP** va bene come sigla nel logo, ma non come dominio principale: .com, .app e .net sono già presi. Inoltre DTaP è il nome del [vaccino pediatrico contro difterite, tetano e pertosse](https://medlineplus.gov/druginfo/meds/a682198.html)*, quindi le ricerche su "dtap" portano a pagine mediche.
- Nelle schede digitali "Tap" è molto usato: [Tapni](https://apps.apple.com/al/app/id1552930233?l=en-gb), [Tap](https://apps.apple.com/us/app/-/id1622918399), [TapSnap](https://play.google.com/store/apps/details?id=com.tapsnap), [TapOnn](https://apps.apple.com/us/app/-/id1601766387). "Digital Tap" da solo è descrittivo e poco distintivo; legato a Donkey Lab diventa riconoscibile.
- Prima di depositare il marchio: ricerca su EUIPO e OEPM, e verifica che Donkey Lab sia già tutelato.
- "Tap" fa pensare alle carte NFC. Qui si scansiona un QR e si toccano le icone: il messaggio deve essere "inquadra, tocca, apri".
- Acquisto proposto: donkeytap.com come principale, donkeytap.app e donkeytap.es come protezione.

### Struttura degli indirizzi

| Indirizzo | Uso |
| --- | --- |
| `donkeytap.com` | Sito commerciale e indirizzo stampato nei QR (`/q/{code}`) |
| `app.donkeytap.com` | Editor dei titolari, area partner, admin |
| `{nome}.donkeytap.com` | Schermata pubblica di ogni profilo; `/p/{slug}` resta valido e reindirizza qui |
| `menu.nomelocale.es` | Dominio del cliente, solo con la personalizzazione |

- Il QR punta sempre al dominio principale, non al sottodominio: se un locale cambia nome, i QR stampati restano validi.
- Per i sottodomini con certificato unico Vercel richiede di [usare i suoi nameserver](https://docs.vercel.com/docs/multi-tenant/domain-management). Quindi il dominio non va comprato su Cloudflare Registrar, che [non permette altri DNS](https://developers.cloudflare.com/registrar/domain-transfers/transfer-to-cloudflare).
- Domini dei clienti: il piano gratuito di Vercel ne ammette [50 per progetto](https://vercel.com/docs/projects/custom-domains); il piano Pro [non ha limite](https://examples.vercel.com/docs/multi-tenant/limits).

### Cosa comprare e quanto costa

| Voce | Servizio proposto | Costo |
| --- | --- | --- |
| Dominio principale .com | Registrar che lasci cambiare i nameserver | Circa [10–15 USD l'anno](https://dev.to/techsifted/best-domain-registrars-in-2026-where-to-actually-buy-your-domain-1h47)*, rinnovo da controllare |
| Varianti di protezione (.app, .es) | Stesso registrar | .app da circa [14 USD l'anno al rinnovo](https://costgoat.com/compare/domains/app)* |
| Web app | [Vercel Pro](https://vercel.com/pricing) | 20 USD al mese |
| Database, accessi, file | [Supabase Pro](https://supabase.com/pricing); gratuito durante lo sviluppo | 25 USD al mese |
| Email di sistema | [Resend](https://resend.com/pricing) | Gratis fino a 3.000 email al mese e 100 al giorno; poi 20 USD al mese |
| Pagamenti (Fase 2) | Stripe | Commissioni sugli incassi, da verificare |
| Account sviluppatore Apple e Google | Solo se si fa l'app negli store | Da verificare in Fase 3 |

Prezzi in dollari, imposte escluse. Non serve un hosting condiviso né un server da gestire. La casella email di assistenza può restare quella di Donkey Lab.

## Mercati futuri

Ogni nuovo mercato deve nascere da un modello e da pochi moduli nuovi sugli stessi blocchi, così il costo di sviluppo cresce meno dei clienti. L'ordine è una proposta: si apre il mercato successivo solo quando il precedente si ripaga.

| Mercato | Cosa compra | Riusa | Da aggiungere | Chi decide |
| --- | --- | --- | --- | --- |
| 1. Turismo: ristoranti, bar, case vacanza | Menù, guida, prenotazioni dirette, eventi | Fasi 1 e 2 | — | Titolare |
| 2. Servizi locali: palestre, centri estetici, studi professionali, negozi, farmacie | Listino, orari, appuntamenti, promozioni a calendario | Schermata, menù usato come listino, R7, K1, E1 | Modelli di categoria; richiesta di appuntamento per fasce orarie | Titolare |
| 3. Hotel e agenzie con molti alloggi | Guide per stanze o case, servizi extra, eventi | C1–C7, E1, più profili per account | Gruppi di profili, ruoli per reparto, modifiche in blocco | Direzione o agenzia |
| 4. Comuni ed enti: scuole, biblioteche, pro loco | Avvisi, calendari, moduli, numeri utili | M1–M3, K1–K5 | Segnalazioni dei cittadini, verifica dell'ente | Ufficio comunicazione, con procedure pubbliche |
| 5. Aziende con venditori e installatori (fotovoltaico, serramenti, immobiliari) | QR su furgone, biglietto e preventivo, con brochure e richiesta di preventivo | A1, QR per campagna (E3), statistiche | Contatti attribuiti a venditore e mezzo; esportazione verso il gestionale | Titolare o direttore commerciale |
| 6. Aziende con prodotti fisici (macchinari, elettrodomestici, arredi) | QR sul prodotto: manuale, garanzia, assistenza, ricambi | File, pannelli, lingue, QR permanente | QR per lotto o numero di serie, registrazione della garanzia, versioni dei manuali | Post-vendita o ufficio tecnico |
| 7. Grandi aziende | Schede di tutti i dipendenti col marchio, fiere, raccolta contatti | P1, personalizzazione, statistiche | Amministrazione centrale, modello imposto ai dipendenti, accesso aziendale (SSO), collegamento al CRM, contratto e fattura annuali | Marketing, IT e acquisti |

Più il prodotto si avvicina a un gestionale, più crescono assistenza e tempi di vendita: le grandi aziende chiedono contratti, sicurezza documentata e fatturazione annuale, e decidono in mesi.

**Quando aprire il mercato successivo** *(soglie proposte)*

- Gli abbonamenti coprono i costi correnti: hosting, strumenti, assistenza.
- Un cliente del mercato attuale si attiva senza l'intervento di Eros.
- Almeno 3–5 clienti del mercato nuovo chiedono la funzione o accettano una prova: si sviluppa su richiesta, non in anticipo.
- Gli incassi del mercato precedente pagano le ore di sviluppo del successivo.

**Regole per Claude Code, valide già dalla Fase 1**

- Tipi di profilo, categorie e modelli sono dati, non codice: un mercato nuovo si aggiunge senza riscrivere la schermata.
- Ogni funzione è un modulo attivabile per profilo tramite `entitlements`, come i plugin.
- Ogni profilo appartiene a un'organizzazione, anche se in Fase 1 ogni organizzazione ha un solo titolare: aggiungerla dopo costa molto di più.
- Lingue, valute, fusi orari e imposte configurabili per paese; nessun valore legato a Tenerife nel codice.
- Contatti e richieste in un formato unico, esportabili in CSV; collegamenti ai gestionali (API e webhook) solo quando un cliente li paga.
- Nessuna funzione costruita per un solo cliente se non può servire anche agli altri della sua categoria.

## Messaggio e filmati per categoria

Ogni filmato mostra il risultato per il titolare, non lo strumento: circa 30 secondi, una sola scena, schermate vere del prodotto *(durata proposta)*. Si preparano quando la funzione mostrata esiste.

| Categoria | Scena | Attenzione |
| --- | --- | --- |
| Ristorante | Il cliente inquadra, guarda menù e Instagram, chiama per l'asporto | Dire che sull'ordine telefonico non c'è commissione; non che sostituisce chi porta clienti e consegna |
| Casa vacanza | Un ospite acquisito direttamente torna e invia la richiesta di prenotazione | Non mostrare un ospite arrivato da Airbnb che prenota fuori; regole di Booking da verificare |
| Comune | Un residente aggiunge il calendario rifiuti e imposta il promemoria della sera prima | Mostrare i passaggi reali di iPhone e Android |

## Decisioni aperte

Nome e dominio vanno chiusi prima di stampare i QR; le altre entro la scadenza indicata, altrimenti vale la proposta dopo conferma.

| Decisione | Stato | Serve entro |
| --- | --- | --- |
| Nome e dominio | **Deciso:** logo Donkey Lab / Digital Tap; donkeytap.com e donkeytap.ch subito, poi .it, .es, .uk reindirizzati al .com; tutto dopo verifica di disponibilità e marchio | Prima stampa |
| Lingue al lancio | **Deciso:** spagnolo, inglese, italiano, tedesco, russo | T4 |
| Cosa ricevono i primi 1.000 | **Deciso:** livello Aperto gratis per sempre; versione Pro a pagamento; più sedi a consuntivo | T6 |
| Prezzo della versione Pro e cosa include | Da decidere (un solo prezzo al mese); funzioni "da Linktree": base gratis, avanzate nel Pro (deciso il 2026-12-21) | T6 |
| Foto di Instagram e TikTok nella pagina | **Deciso:** non in Fase 1; in Fase 2 solo se i clienti le chiedono (L11) | Fase 2 |
| Pixel di Meta e Google Analytics | **Deciso:** modulo Pro che il titolare attiva, con consenso del visitatore sulla sua pagina (L7) | dopo il T7 |
| Compenso del segnalatore | **Deciso:** 10% dei pagamenti dei primi 12 mesi, in un'unica soluzione | Fase 2 |
| Durata del 10% dell'agente | **Deciso:** finché il cliente paga e il contratto d'agenzia è attivo; contratto da far rivedere a un legale | Fase 2 |
| Conservazione dei dati | **Deciso:** 24 mesi le statistiche, 90 giorni i moduli chiusi | T6 |
| Prezzo della personalizzazione | Da testare con i primi clienti | Fase 2 |
| App negli store o solo web app installabile | Decidere sui numeri di W4 | Prima della Fase 3 |
