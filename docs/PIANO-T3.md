# T3 — QR permanente e download

Piano approvato da Eros il 2026-12-21. Ramo `t3-qr`, in `main` solo dopo la sua prova.

## Decisioni di Eros

- **Dominio non ancora comprato.** Finché `QR_BASE_URL` è un indirizzo di prova (Vercel, locale), i file portano la scritta **"PROVA – non stampare"** e il nome del file inizia con `PROVA-`. Quando il dominio è collegato basta cambiare `QR_BASE_URL`: la scritta sparisce da sola. Consiglio: comprare donkeytap.com prima di stampare qualsiasi QR.
- **Un QR principale per pagina, subito**, più altri QR per le campagne (volantino, tavolo, evento), ognuno con le sue scansioni.
- **Destinazione:** la schermata oppure una scheda (pannello o Wi-Fi) della stessa pagina.
- **File:** QR da solo (PNG, SVG) e **cartoncino pronto** (A6 da tavolo, adesivo quadrato 8×8 cm). SVG per la tipografia; PDF in arrivo (vedi "Da confermare").

## Schema (migrazioni `…_t3_*`)

| Tabella | Campi |
| --- | --- |
| `qr_codes` | `code` (8 caratteri casuali, senza 0/o/1/i/l, immutabile), `profile_id`, `tile_id` (scheda o null = schermata), `name` (campagna), `is_primary`, `active`, `created_at` |
| `events` | contatori giornalieri: `profile_id`, `qr_id`, `tile_id`, `kind` (`scan`, `panel`, `call`, `whatsapp`, `email`, `map`, `link`, `save`, `share`), `day` (fuso dell'organizzazione), `count`. Nessun IP, nessun cookie, nessun dato del visitatore |

- Il QR principale nasce con il profilo (trigger) ed è sempre acceso; non si cancella. I QR delle campagne si spengono: spenti aprono la schermata e non contano più per la campagna (principio 4: un QR stampato non porta mai a una pagina vuota).
- Codice, profilo e "principale" non si possono cambiare (trigger). La scheda deve essere un pannello o un Wi-Fi dello stesso profilo.
- RLS: legge e modifica solo chi può modificare il profilo; gli eventi li legge solo chi è nell'organizzazione e li scrivono solo `scan_qr` e `record_event` (security definer).
- Conservazione: `purge_old_events()` cancella i contatori più vecchi di 24 mesi (da chiamare con un'attività pianificata nel T6).

## Indirizzi

| Indirizzo | Cosa fa |
| --- | --- |
| `/q/{codice}` | Conta la scansione (non per robot e anteprime dei link) e risponde 302, senza cache, verso `/p/{slug}` o `/p/{slug}/i/{scheda}`. Funziona anche dopo un cambio di slug |
| `/api/e` | Riceve i tocchi dalla schermata pubblica (`sendBeacon`, `{s, k, t}`), risponde sempre 204 |
| `/app/p/{id}/qr` | Editor: elenco dei QR con scansioni degli ultimi 30 giorni, download, cambio destinazione, nuovo QR per campagna, spegni/riaccendi |
| `/app/p/{id}/qr/{qr}/{file}` | Download (`qr.png`, `qr.svg`, `a6.svg`, `sticker.svg`), solo per chi modifica il profilo |

## Come è fatta

- Logica pura: `src/lib/qr.ts` (codici, indirizzi, robot, tipi di tocco) e `src/lib/qr-card.ts` (disegno del QR e dei cartoncini in millimetri, lo stesso servirà al PDF). Test in `tests/unit/qr.test.ts`.
- Conteggio dei tocchi: attributi `data-ev` sulla schermata (`phone-screen.tsx`) e `EventBeacon` in `client-parts.tsx`, solo sulle pagine pubbliche `/p/…` (non nell'anteprima dell'editor).
- Test dei permessi: `tests/db/t3-qr-events.rls.test.ts`; percorso dal telefono: `tests/e2e/qr.spec.ts`.

## Scostamenti e rischi

- **PNG di prova:** il PNG non ha ancora la scritta (servirebbe un convertitore d'immagini): finché l'indirizzo è di prova il QR è **rosso** e il file si chiama `PROVA-…png`.
- **Testi negli SVG:** oggi sono testo con il font Inter (o Arial). Le tipografie preferiscono i testi "in tracciati"; arriva con la stessa libreria del PDF.
- **Esempi e demo:** `seed.sql` e `demo/borza.sql` vengono ricaricati a ogni pubblicazione, quindi i loro QR cambiano codice ogni volta. Vanno bene per provare, non per stampare. Per un cliente vero (anche Borza) il profilo va creato dall'editor, così il QR resta per sempre.
- **Indirizzo di prova su Vercel:** `QR_BASE_URL` punta oggi a `donkeytap-git-main-donkey-lab1.vercel.app`, che chiede l'accesso a Vercel. Per provare dal telefono va messo `https://donkeytap.vercel.app` (Vercel → Settings → Environment Variables, poi Redeploy).

## Da confermare

- **PDF del cartoncino:** `pdf-lib` è approvata. Per scrivere il russo e i nomi con lettere speciali serve anche `@pdf-lib/fontkit` con il file del font Inter (licenza OFL) nel repository; la stessa coppia trasforma i testi degli SVG in tracciati. Per mettere il logo nel PDF e la scritta di prova nel PNG serve `sharp` (già installata da Next.js, andrebbe dichiarata).

## Prova dal telefono

1. Su Vercel imposta `QR_BASE_URL` = `https://donkeytap.vercel.app` e ripubblica.
2. Apri `/app`, entra in una tua pagina pubblicata → **QR da stampare**: c'è il QR principale con la scritta di prova.
3. Scarica "Cartoncino A6 · SVG" e aprilo: nome, "Inquadrami", QR, indirizzo breve, scritta rossa.
4. Inquadra il QR mostrato nella pagina con un altro telefono: si apre la schermata. Ricarica la pagina QR: "1 scansione".
5. **Cambia destinazione** → una scheda (es. Orari) → Salva. Inquadra di nuovo lo stesso QR: ora si apre la scheda.
6. Crea un QR "Volantino prova", spegnilo e inquadralo: apre la schermata.
