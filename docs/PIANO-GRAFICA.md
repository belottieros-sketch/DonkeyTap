# Piano T1.5: nuova grafica della schermata (da confermare)

2026-12-18 · proposta di Claude Code, prima di T2.

## Decisioni di Eros (2026-12-18)

1. **Griglia 4×6 a pagine**, sfogliate a destra e sinistra con i puntini sotto. **Sostituisce la decisione D3** (scorrimento verticale) di `docs/PROPOSTA-T0.md`.
2. **In alto un widget compatto**: logo o foto del titolare, nome, una riga di descrizione, aperto/chiuso.
3. **Sfondo a tutto schermo** scelto da una raccolta di immagini fornite da DonkeyTap (gratis); sfondo personalizzato come modulo a pagamento (`entitlements`).
4. **Loghi dei servizi da Simple Icons** (licenza CC0), partendo dagli screenshot inviati da Eros.
5. **Icone stile app vere:** fondo del colore del marchio con simbolo bianco, oppure fondo bianco con logo colorato.
6. **Marchi senza logo ufficiale disponibile** (Amazon, TheFork, Babbel, Yandex Music, Ask.fm, Trovo): icona generica con il nome, finché Eros non fornisce il file (elenco in `docs/ICONE-DA-FORNIRE.md`).
7. **Stile scelto: A · Vetro** (riquadro in alto e barra in basso trasparenti e sfocati sopra lo sfondo), dopo la pagina di confronto con tre varianti.
8. **Icone nostre piatte a colori:** ogni icona con la sua sfumatura, su piastrella bianca di giorno; di notte (telefono in modalità scura) riquadro, barra e piastrelle in vetro scuro. Niente 3D. I loghi dei marchi seguono l'icona ufficiale di ogni app: colori, fondo e grandezza del simbolo per marchio; Google, Maps e Gmail a colori dai file ufficiali.

## Catalogo dei servizi

Negli screenshot ci sono circa 75 servizi in 8 gruppi (più usati, contatto, social, business, portfolio, finanza, musica, altro).

**Già disponibili in Simple Icons (66):** WhatsApp, Instagram, Google, Google Maps, VK, Signal, Telegram, Keybase, Viber, Zoom, Discord, LINE, Gmail, Threema, WeChat, Threads, TikTok, Snapchat, X, Twitch, Facebook, Messenger, Qzone, YouTube, Zillow, Tripadvisor, Yelp, Booking.com, Blogger, GitHub, VSCO, Patreon, Behance, Dribbble, Pinterest, Flickr, Upwork, Xing, Medium, Freelancer, Fiverr, what3words, kununu, Quora, Reddit, Tumblr, Vimeo, Cash App, Venmo, Monzo, PayPal, Revolut, Mixcloud, SoundCloud, Spotify, TIDAL, Deezer, Calendly, Clubhouse, Meetup; in più, utili per i nostri clienti: Airbnb, Uber Eats, Glovo, Just Eat, Deliveroo.

**Non disponibili in Simple Icons:** LinkedIn, Slack, Amazon, Eventbrite, Babbel, Yandex Music, TheFork, Ask.fm, Trovo, Skype (servizio chiuso nel 2025).

**Esclusi per regola (CLAUDE.md, niente marchi Apple):** Apple Music e le icone delle app Apple (Telefono, Messaggi, Contatti, Mail, Mappe). Per telefono, SMS, email, scheda contatto, link personalizzato, menù e mappa disegno icone nostre originali.

**Proposta:** il catalogo dei servizi diventa una tabella del database (`link_services`: chiave, gruppo, nome, colori, icona, formato del collegamento, ad esempio `https://instagram.com/{utente}`). In T2 l'editor la mostra al titolare, che sceglie il servizio e scrive solo il nome utente o il numero. Dati, non codice: un servizio nuovo si aggiunge dall'admin.

## Limiti da conoscere

- Simple Icons ha ogni logo **in un solo colore**. Per i marchi a più colori (Google, Google Maps, Gmail, Instagram) il risultato è il simbolo bianco su un fondo del colore del marchio, oppure il simbolo colorato su fondo bianco. Le versioni a più colori si aggiungono più avanti dai kit ufficiali, un marchio alla volta.
- I loghi restano **come li pubblica il marchio**: niente modifiche di forma o colore oltre a quanto permesso dalle linee guida.

## Cosa costruisco dopo la conferma

1. **Pagina di confronto** con 2–3 varianti sulle stesse schermate di esempio, da guardare sul telefono.
2. Nella variante scelta: griglia 4×6 a pagine con i puntini, widget in alto, sfondi della raccolta, loghi dei servizi, icone nostre per le funzioni.
3. Migrazione con il catalogo `link_services`, la raccolta di sfondi e i dati di esempio aggiornati.
4. Test aggiornati: nessuno scorrimento orizzontale della pagina a 360 px (le pagine di icone scorrono dentro la griglia), russo, contrasto dei nomi sopra la foto di sfondo, aree toccabili, pagine sfogliabili anche da tastiera e lettore di schermo, "riduci movimento".

## Sfondi gratuiti (2026-12-18)

20 foto fornite da Eros, ritagliate (senza la cornice dei mockup di telefono), larghe al massimo 828 px e convertite in WebP in `assets/backgrounds/` (in tutto circa 900 KB). **Fonte:** abbonamento Freepik di Eros (oggi Magnific, magnific.com). Conservare l'elenco dei download con le licenze; da verificare nella licenza l'uso come sfondo che i clienti scelgono dentro il servizio.

| Gruppo | Sfondi |
| --- | --- |
| Ristoranti | bistrot-giardino, cena-scura, pasta-marmo, cucina-cucchiaio |
| Mare | spiaggia-tramonto, mare-onde, mare-scogli |
| Città | citta-viale, citta-acqua, citta-tramonto |
| Paesaggi | valle-tramonto, cielo-rosso, mare-di-nuvole, montagne-alba, strada-deserto, montagne-rosse, luna-rossa, luna-rossa-notte, foresta-notte, dune |

- Su foto chiare i testi diventano scuri da soli (luminosità misurata sull'immagine); su tutte un velo leggero aiuta la lettura dei nomi.
- Bassa risoluzione (meno di 500 px): cucina-cucchiaio, foresta-notte, luna-rossa. `dune` ricorda lo sfondo di macOS: Eros ha deciso di tenerla.

## Nell'app (2026-12-18)

| Cosa | Dove |
| --- | --- |
| Tabelle | `link_services` (74 servizi: 69 con logo, 5 con icona generica) e `backgrounds` (20 sfondi), migrazioni `…_t15_services_backgrounds.sql`, `…_t15_configuration_data.sql` e `…_t15_more_services.sql`; `profiles.background`, `tiles.service` |
| Loghi | `public/brand/`, generati con `npm run brand:icons` da Simple Icons e dai file ufficiali |
| Sfondi | `public/sfondi/` |
| Schermata | `src/components/phone-screen/phone-screen.tsx`, stile in `src/app/globals.css` (sezione "Stile Vetro") |
| Pagine 4×6 | `src/lib/screen/pages.ts`: prima pagina 16 icone (12 con l'avviso), poi fino a 24 |

- **Catalogo completo degli screenshot:** 74 servizi. Amazon (serve il permesso scritto), Babbel, Yandex Music, Ask.fm e Trovo sono nel catalogo con l'icona generica (`icon` null) finché non arriva il file ufficiale. Esclusi Skype (chiuso nel 2025) e i marchi Apple.
- **Limite:** Flickr è in un solo colore (manca il puntino rosa), come tutti i marchi presi da Simple Icons.
- **Sfondi premium:** colonna `premium`; finché non esistono i moduli a pagamento li assegna solo l'admin.
- **Forma delle icone:** una sola, con angoli arrotondati, in tutti i profili e su tutti gli sfondi (decisione di Eros, 2026-12-18); il tema decide solo il colore d'accento.
- **Colore scelto dal titolare per un'icona (`tiles.color`):** nello stile Vetro non si usa, perché ogni icona nostra ha il suo gradiente. Da confermare con Eros.
- **Fondo sotto la foto:** scuro (o chiaro per le foto chiare), visibile mentre la foto si carica; tiene leggibili i testi anche senza foto.
- **Test:** pagine con puntini e frecce, sfondo e tono, loghi (file esistenti, Amazon assente), vetro scuro di notte; permessi delle nuove tabelle con due account; nessuno scorrimento orizzontale a 360 px in 5 lingue; axe WCAG 2.2 AA.

## Marchio DonkeyTap nella versione gratuita (scelte di Eros, 2026-12-18)

1. **Fascia sopra la barra in basso:** piccola scritta DONKEY LAB · Digital Tap tra i puntini e la barra, sempre visibile, senza coprire le icone del titolare.
2. **Schermata di avvio con il logo a ogni apertura**, per circa 1 secondo, anche se la pagina è già pronta.
3. **Al tocco** il marchio apre la pagina "Crea la tua pagina" di DonkeyTap. Vale anche nella schermata **Piattaforme** delle case vacanza (C3: la registrazione a DonkeyTap è ammessa ovunque).
4. **Si può togliere** con un modulo a pagamento "Senza marchio", acceso per profilo (`entitlements`); il prezzo sta nel database e si cambia dall'admin.

### Da tenere presente

- **Tempo di apertura:** la regola è "utilizzabile entro 2 secondi su 4G". Un avvio fisso di 1 secondo ne consuma metà. Deciso (Eros, 2026-12-18): avvio di **0,8 secondi**, che si chiude prima se il visitatore tocca lo schermo, mostrato **solo alla prima apertura della sessione** (non a ogni ritorno dal pannello o al cambio lingua) e saltato con "riduci movimento".
- **Lettori di schermo:** l'avvio è decorativo (nascosto ai lettori di schermo), così chi usa un lettore non aspetta.
- **File del logo:** arrivati il 2026-12-18 (SVG, versione per sfondi chiari e negativa per sfondi scuri), in `assets/brand-originals/` e `public/brand/donkeytap-*.svg`. Manca la pagina "Crea la tua pagina" (in T2 ci sarà la registrazione; fino ad allora porta a una pagina segnaposto).

### Schema (confermato da Eros il 2026-12-18, migrazione `…_t15_modules_entitlements.sql`)

| Tabella | Campi | Note |
| --- | --- | --- |
| `modules` | chiave (es. `no_branding`, `custom_background`), nomi per lingua, descrizione per lingua, prezzo mensile in centesimi, valuta, attivo | Catalogo dei moduli a pagamento: dati, non codice. Lettura pubblica, scrittura solo admin. |
| `entitlements` | profilo, modulo, origine (`admin`, `gift`, `subscription`), dal, al (facoltativo), creato da | Un modulo acceso per un profilo. In Fase 1 lo accende solo l'admin (o un regalo); con Stripe (Fase 2) lo accende il webhook. Il titolare legge i suoi, non li scrive. |

- `get_public_screen` restituisce `branding: true/false` (vero se il profilo non ha `no_branding` attivo oggi).
- Lo stesso schema sblocca gli sfondi `premium` (modulo `custom_background`), che oggi assegna solo l'admin.

### Fatto (2026-12-18)

- **Fascia:** logo in una pillola di vetro sopra la barra (alta almeno 44 px, logo di 28 px), chiaro sulle foto chiare e negativo su quelle scure e di notte. Porta a `/crea` ("Crea la tua pagina", segnaposto fino alla registrazione di T2), anche nella schermata Piattaforme.
- **Avvio:** logo a tutto schermo per 0,8 s alla prima apertura della sessione (`sessionStorage`), si chiude al tocco, non compare con "riduci movimento", nascosto ai lettori di schermo.
- **Moduli:** `no_branding` (3 €/mese) e `custom_background` (2 €/mese). **Prezzi provvisori**, da confermare con Eros; si cambiano dall'admin. Nei dati di esempio Solar ha "Senza marchio".
- **Test:** permessi con due account (`tests/db/modules-entitlements.rls.test.ts`), fascia, avvio, "riduci movimento", "Senza marchio" e `/crea` in russo (`tests/e2e/screen.spec.ts`).

## Chiusura T1.5 (2026-12-18)

- `npm run check` verde: lint, tipi, 74 test Vitest (compresi i permessi con due account) e 64 test Playwright su telefono 360 px.
- Prezzi di `no_branding` e `custom_background`: restano segnaposto; con la versione **Pro** a prezzo unico (decisione aperta per T6) non si mostrano ai clienti.
- Restano per T2/T5: togliere la doppia schermata delle case (`direct_guest`), vetrina (G1), QR Wi‑Fi per casa.

### Prova dal telefono (dopo l'unione in `main`)

1. Apri https://donkeytap.vercel.app/p/trattoria-del-molo: avvio col logo per un attimo, poi la griglia; sotto, la fascia "DonkeyTap" sopra la barra.
2. Tocca la fascia: si apre "Crea la tua pagina" nella tua lingua.
3. Ricarica: l'avvio non ricompare nella stessa sessione.
4. Sfoglia le pagine di lato: tutte le icone hanno la stessa forma, i loghi dei servizi sono quelli ufficiali.
5. Apri https://donkeytap.vercel.app/p/solar-esempio: nessuna fascia e nessun avvio (modulo "Senza marchio").
6. Apri https://donkeytap.vercel.app/p/casa-atlantico?lang=ru: testi in cirillico, nessuno scorrimento orizzontale.
7. Di sera (o col tema scuro) vetro e icone diventano scuri e il logo della fascia passa al negativo.
