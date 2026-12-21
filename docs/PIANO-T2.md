# T2 — Accesso, organizzazioni, editor dal telefono, permessi

Piano approvato da Eros il 2026-12-18 ("Approvo il T2"). **Chiusa il 2026-12-21** dopo la prova di Eros dal telefono e dal computer; aggiunte durante la prova: link Admin in alto, icona farmacia, icone a colori nella scelta, numeri brevi (112) e fino a 12 pulsanti per scheda. Criterio di chiusura (CLAUDE.md): **un secondo account non legge bozze né modifica dati del primo**.

## Scelte confermate

| Domanda | Scelta di Eros |
| --- | --- |
| Accesso | Codice di 6 cifre via email (niente password) |
| Registrazione | Solo con invito (codice creato dall'admin) |
| Editor | Profilo e icone, caricare il logo, sfondo e tema, collaboratori |
| Contratto (C3) | Testo segnaposto e registro dei consensi con la versione |

## Cosa c'è

- **Accesso** `/accedi`: email → codice → editor. Chi non ha un account entra solo con un codice d'invito (o con il link di un collaboratore). Limiti: Supabase Auth (email all'ora, tentativi) e `start_organization` (10 codici sbagliati all'ora per utente).
- **Benvenuto** `/app/benvenuto`: codice d'invito, nome dell'organizzazione, accettazione del contratto. Il consenso resta in `consents` con la versione del testo.
- **Le mie pagine** `/app` e **Nuova pagina** `/app/nuova` dai 5 modelli (ristorante, casa, Comune, persona, azienda): la pagina nasce in bozza.
- **Pagina** `/app/p/{id}`: anteprima (anche in bozza, solo per chi lavora con il titolare), pubblica/torna bozza, elimina (solo il titolare).
  - **Nome, descrizione e logo**: nome, riga di descrizione, indirizzo (`/p/…`, il vecchio resta valido 12 mesi), vetrina (G1), logo ridotto a 512 px nel telefono.
  - **Icone**: servizio (con logo), link, telefono, WhatsApp, email, mappa, scheda, Wi-Fi; nascondi, sposta, modifica, elimina; "Nella barra" per i contatti (massimo 4 azioni, lo controlla il database); suggerimenti dal modello.
  - **Sfondo, colori e barra**: sfondi della raccolta (quelli premium solo con il modulo), tema, Salva e Condividi nella barra.
- **Organizzazione** `/app/organizzazione`: dati (paese, valuta, fuso orario), lingua dell'editor, persone, invito di un collaboratore (link da copiare, valido 14 giorni), inviti in attesa.
- **Admin** `/app/admin`: crea e elenca i codici d'invito.
- **Contratto** `/contratto`: testo segnaposto, da sostituire con quello del professionista (nuova versione in `legal_documents`).
- **C2**: tolte le schermate Ospiti diretti; ogni profilo ha una sola schermata.

## Scostamenti da segnalare

- **Invito dei collaboratori**: è un link da copiare e mandare (WhatsApp, email), non un'email automatica: oggi non c'è un servizio email per mandarla. Quando ci sarà (vedi sotto), si può aggiungere l'invio.
- **Traduzioni dei contenuti**: l'editor salva i testi nella lingua predefinita del profilo; le altre lingue (già nel database) si modificano da T4, insieme al menù.

## Test

| Test | Cosa controlla |
| --- | --- |
| `tests/db/t2-access-editor.rls.test.ts` (13) | Invito e contratto, limite dei tentativi, solo l'admin crea codici, nuova pagina, anteprima solo ai membri, logo nella cartella del proprio profilo, inviti legati all'email, l'editor non elimina né gestisce persone, **B non vede né modifica A** |
| `tests/unit/editor-tiles.test.ts` | Dal modulo all'icona: link solo `https`, telefoni, Wi-Fi, schede, ordine, slug |
| `tests/e2e/editor.spec.ts` (360 px) | Email sconosciuta senza invito respinta; invito → codice email → contratto → nuova pagina → icona → logo → anteprima → pubblica → pagina pubblica; il secondo account non apre pagine, icone, dati né anteprima del primo |

## Da fare per Eros prima della prova online

1. **Modello dell'email** (Supabase → Authentication → Emails): in "Magic link" e "Confirm signup" incolla il contenuto di `supabase/templates/codice-accesso.html` e come oggetto `DonkeyTap: {{ .Token }}`. Senza questo passo arriva un link invece del codice.
2. **Diventare admin** (Supabase → SQL editor), dopo il primo accesso con un invito:
   - il primo codice d'invito si crea dallo stesso editor SQL: `select public.new_invite_code();` restituisce un codice nuovo, poi `insert into public.invite_codes (code, max_uses, note) values ('CODICE', 1, 'Eros');`
   - dopo l'accesso: `update public.user_settings set platform_role = 'admin' where user_id = (select id from auth.users where email = 'la-tua-email');`
3. **Email ad altre persone**: il servizio email incluso in Supabase scrive solo agli indirizzi del team del progetto (e poche all'ora). Per i titolari serve un account SMTP (es. Resend), da impostare in Supabase → Authentication → SMTP. Le credenziali vanno solo lì, mai nella chat.

## Prova dal telefono

1. Apri l'indirizzo dell'anteprima (o, dopo il passaggio in `main`, https://donkeytap.vercel.app) e tocca **Entra nell'editor**.
2. Scrivi la tua email, segna **Sono nuovo, ho un codice d'invito**, scrivi il codice e tocca **Ricevi il codice**.
3. Scrivi le 6 cifre arrivate per email.
4. Dai un nome all'organizzazione, apri e leggi il contratto (segnaposto), segna l'accettazione, continua.
5. Crea una pagina dal modello **Ristorante**: nome e indirizzo si propongono da soli.
6. **Icone → Aggiungi un'icona → Telefono**: etichetta, numero, "Nella barra". Salva. Prova anche un servizio (Instagram con il nome utente) e una scheda.
7. **Nome, descrizione e logo**: scegli una foto dal telefono; compare tonda in alto.
8. **Sfondo, colori e barra**: cambia sfondo e colori, salva.
9. **Anteprima**: la pagina in bozza come la vedrà il cliente.
10. **Pubblica**, poi apri il link `/p/…` da un'altra finestra in incognito: la pagina c'è. **Torna bozza**: in incognito sparisce.
11. **Organizzazione → Invita un collaboratore**: copia il link e aprilo da un altro telefono con l'email invitata (deve essere un indirizzo del team Supabase finché non c'è lo SMTP).
12. Da un secondo account (altro invito): le tue pagine non compaiono e i loro indirizzi `/app/p/…` non si aprono.
