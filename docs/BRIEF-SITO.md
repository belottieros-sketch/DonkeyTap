# DonkeyTap: sito web e collegamento del dominio

Brief per Claude Code. Origine: chat del 23 dicembre 2026.
**Da usare quando l'app è finita.**

## Il tuo compito

Costruisci il sito pubblico di DonkeyTap **dentro il progetto Next.js esistente** e preparalo per il lancio su donkeytap.com.

Procedi così:

1. Leggi il repository, il file CLAUDE.md se c'è e le specifiche già presenti. Non modificare ancora nulla.
2. Confronta questo brief con lo stato reale dell'app. Se si contraddicono, segnalalo: il codice e le specifiche più recenti possono aver superato questo documento.
3. Fammi in un solo messaggio le domande elencate in "Decisioni aperte" che non trovi già risolte.
4. Presenta un piano breve per fasi e aspetta il mio ok.
5. Lavora su un branch separato e mostrami ogni fase in una preview di Vercel.

Rispondimi in italiano, con parole semplici: non sono un programmatore.

### Cose da non fare senza il mio ok esplicito

- Pubblicare in produzione o unire al branch principale
- Modificare o cancellare dati e tabelle del database, o lanciare migrazioni su dati reali
- Collegare il dominio o cambiare i DNS
- Attivare servizi a pagamento o campagne pubblicitarie
- Scrivere password, chiavi o token nel codice: vanno nelle variabili d'ambiente

## Il prodotto in breve

DonkeyTap dà a ogni attività una pagina che si apre da un QR. Il visitatore vede una **schermata in stile telefono**, con le icone scelte dal titolare.

- Il visitatore **non scarica nulla**: tutto si apre nel browser. L'app serve solo a chi vuole salvare i contatti.
- Non vendiamo tessere: vendiamo un servizio che semplifica il lavoro e riduce i costi di altre app.

| Pubblico | Cosa ottiene |
|---|---|
| **Ristoranti e bar** | Menù QR gratuito, prenotazioni e asporto per telefono, Instagram, concorsi foto |
| **Case vacanza** | QR con Wi-Fi e informazioni, prenotazione diretta |
| **Comuni** | Pagina gratuita e lettera con QR alle famiglie |
| **Privati** | In una fase successiva |

**Lancio:** case vacanza e ristoranti di Tenerife Sud. I primi 1.000 clienti hanno la base gratis per sempre e pagano solo i plugin.
**Ricavi:** plugin da 2–5 € al mese, abbonamento separato per la personalizzazione con il marchio del cliente, piccolo gestionale per aziende più grandi.

## Situazione tecnica

| Elemento | Stato |
|---|---|
| App | Next.js su Vercel, progetto `donkeytap`, team DonkeyLab |
| Codice | GitHub, `belottieros-sketch/DonkeyTap` |
| Database | Supabase, organizzazione DonkeyLab; al 18/12/2026 c'era il progetto di prova `donkeytap-prova` (Francoforte) |
| Dominio | donkeytap.com, acquistato su Aruba il 23/12/2026 per 2 anni, "Dominio con email" |
| Email | 5 caselle da 1 GB su Aruba, da creare |

Il 23/12/2026 l'attivazione del dominio era ancora in corso. Verifica prima di procedere.

**Decisione presa:** niente WordPress e niente hosting Aruba. Sito e app stanno nello stesso progetto Next.js.

## Struttura degli indirizzi

- `donkeytap.com`: sito vetrina
- `donkeytap.com/nome-locale`: pagine aperte dai QR

**Attenzione ai conflitti.** I nomi dei locali condividono lo spazio con le pagine del sito. Prevedi un elenco di nomi riservati che i clienti non possono scegliere: codici lingua, prezzi, accesso, blog, api, pagine legali e simili. Controlla che nessun nome già registrato sia in conflitto.

**I QR stampati devono funzionare sempre.** Se un cliente cambia nome, il vecchio indirizzo deve reindirizzare al nuovo e non deve essere riassegnato ad altri.

## Direzione grafica

Un misto tra due riferimenti: **Tapni per estetica e organizzazione, Linktree per le funzioni**. Prendi i principi, non copiare testi, immagini, loghi o layout.

Da Tapni (tapni.com):
- sfondo chiaro, sfumature morbide, schede arrotondate, un solo colore forte
- titoli grandi e brevi, molto spazio
- barra del menù arrotondata, con un solo pulsante principale
- prova dal vivo del prodotto dentro la home

Da Linktree (linktr.ee):
- partenza immediata: scrivi il nome della tua pagina e inizi gratis
- link, temi, QR, statistiche, raccolta contatti, vendite e integrazioni
- piani facili da confrontare

L'identità deve essere quella di Donkey Lab: logo "Donkey Lab" sopra e nome del prodotto sotto. Usa i file ufficiali del marchio; se non li trovi, chiedimeli e non inventare un logo.

### L'elemento da ricordare

Un **telefono interattivo** nella home. Il visitatore tocca le icone e prova DonkeyTap senza registrarsi, scegliendo tra esempi di ristorante, casa vacanza e Comune. Deve funzionare bene con il pollice, da tastiera e con le animazioni ridotte.

## Contenuto della home

1. Promessa in una frase, campo `donkeytap.com/tuo-locale` con controllo della disponibilità e pulsante "Crea gratis"
2. Telefono interattivo
3. Come funziona, in 3 passi
4. Per chi è: ristoranti, case vacanza, Comuni
5. Vantaggi: nessuna app da scaricare, QR che non cambia, contenuti sempre aggiornabili
6. Prezzi in sintesi
7. Casi reali e recensioni, **solo se autentici**. Finché non ci sono, ometti la sezione: niente recensioni, numeri o loghi inventati
8. Domande frequenti
9. Invito finale a creare la pagina

## Pagine

**Al lancio:** home, prezzi, ristoranti, case vacanza, generatore di QR gratuito, domande frequenti, contatti, pagine legali.

**Dopo:** Comuni, confronti con altri servizi, blog, programma segnalatori e agenti.

- Segnalatore: 10% dei pagamenti del primo anno, una tantum
- Agente a contratto: 10% finché il cliente paga

## Lingue

Al lancio: **spagnolo, inglese, italiano, tedesco, russo**.

- Un indirizzo per ogni lingua, con selettore visibile
- Nessun reindirizzamento forzato in base al Paese: suggerisci la lingua e lascia scegliere
- Testi adattati, non tradotti parola per parola. Segnala quelli da far rivedere a un madrelingua

## SEO

- Pagine vetrina generate in anticipo, veloci e leggibili anche senza JavaScript
- Titolo, descrizione e immagine social unici per ogni pagina e lingua
- `hreflang` completo con `x-default`, indirizzi canonici, sitemap e robots.txt
- Dati strutturati solo se corrispondono a ciò che si vede nella pagina
- Un solo titolo principale per pagina, testi alternativi alle immagini, link interni chiari
- Una pagina per ogni intenzione di ricerca: menù QR per ristoranti, QR per case vacanza, QR per Comuni

**Profili dei clienti:**
- indicizzabili solo se pubblici e completi
- pagine con Wi-Fi, codici d'accesso o informazioni per gli ospiti: `noindex` **e** protezione reale. Il solo `noindex` non le rende private

Obiettivo di velocità, da telefono: LCP sotto 2,5 s, INP sotto 200 ms, CLS sotto 0,1. La posizione su Google non si può garantire, quindi non prometterla nei testi.

## SEM e misurazione

- Pagine di atterraggio per campagna, con un solo pulsante e senza distrazioni
- Conversioni: registrazione, pagina pubblicata, primo plugin pagato
- Parametri UTM conservati fino alla registrazione
- Statistiche e pubblicità attive solo dopo il consenso; rifiutare deve essere facile quanto accettare
- Prima campagna: ristoranti e case vacanza di Tenerife Sud, in spagnolo, inglese e italiano

## Privacy, sicurezza e accessibilità

- Statistiche conservate 24 mesi, dati dei moduli 90 giorni
- Regole di accesso del database verificate: ogni cliente vede e modifica solo i propri dati
- Protezione dallo spam su moduli e registrazione
- Accessibilità: obiettivo WCAG 2.2 livello AA
- Testi legali da far controllare a un professionista. Lascia segnaposto evidenti per i dati della società

## Email

- Caselle Aruba per la posta di tutti i giorni: info@ e supporto@
- Email automatiche (conferme, recupero password): servizio dedicato, da scegliere insieme
- SPF, DKIM e DMARC configurati per entrambi, con **un solo record SPF** che li comprenda

## Collegamento del dominio

Solo dopo il mio ok sulla versione finale:

1. Verifica che il dominio sia attivo e annota tutti i record DNS attuali.
2. Aggiungi `donkeytap.com` e `www.donkeytap.com` al progetto Vercel e scegli una versione principale, con l'altra reindirizzata.
3. Usa **i valori mostrati da Vercel in quel momento**, non valori a memoria.
4. Dammi l'elenco esatto dei record da cambiare: li inserisco io su Aruba.
5. **Non toccare i record della posta (MX e collegati)** e non spostare i nameserver, altrimenti le email si fermano.
6. Verifica HTTPS, reindirizzamenti, invio e ricezione delle email.
7. Aggiorna gli indirizzi autorizzati per accesso e recupero password in Supabase e negli altri servizi.

Altri domini previsti: donkeytap.ch per il mercato svizzero; .it, .es e .uk reindirizzati al .com. Al 23/12/2026 risulta acquistato solo il .com.

Prima del lancio commerciale verifica anche il piano Vercel: quello gratuito è per uso non commerciale. Controlla condizioni e prezzi aggiornati.

## Decisioni aperte

1. **Nome del prodotto:** la decisione del 1° dicembre era "Digital Tap" sotto il logo Donkey Lab, ma dominio e progetto sono "DonkeyTap". Quale nome va su sito e logo?
2. **Società che fattura:** non ancora scelta. Serve per condizioni di vendita, privacy, pagamenti e piè di pagina.
3. **Pagamenti:** quale servizio usare, dopo aver scelto la società.
4. **Prezzi:** importo dei singoli plugin e possibile pacchetto. Con quattro o cinque plugin il totale può superare i 12 € al mese (con pagamento annuale) del piano Pro di Linktree, prezzo visto il 23/12/2026.
5. **Colore principale e file del marchio.**
6. **Mercato svizzero:** donkeytap.ch come sito proprio o reindirizzato al .com?

## Fasi

| Fase | Risultato da mostrarmi |
|---|---|
| 1 | Analisi, domande e piano |
| 2 | Home in italiano con telefono interattivo, in preview |
| 3 | Altre pagine del lancio |
| 4 | Cinque lingue e SEO |
| 5 | Consenso, conversioni ed email automatiche |
| 6 | Controlli finali, poi dominio |

## Il lavoro è finito quando

- [ ] Creazione della pagina e apertura dal QR funzionano su iPhone e Android reali
- [ ] Le pagine e i QR già esistenti continuano a funzionare
- [ ] Nessun nome di locale entra in conflitto con le pagine del sito
- [ ] Le cinque lingue sono complete, senza testi mancanti
- [ ] Gli obiettivi di velocità sono misurati e riportati
- [ ] Wi-Fi e informazioni private non sono accessibili né indicizzati
- [ ] Senza consenso non parte alcun tracciamento pubblicitario
- [ ] Le email si inviano e si ricevono dopo il cambio DNS
- [ ] Non ci sono recensioni, numeri o clienti inventati
- [ ] So come tornare alla versione precedente se qualcosa va storto

**Inizia dalla fase 1. Non scrivere codice prima del mio ok al piano.**
