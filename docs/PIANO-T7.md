# T7 — Passaggio da Linktree

**Chiusa il 2026-12-25:** in `main`, provata da Eros dal telefono.

Decisioni di Eros del 2026-12-25: si prende spunto dalle funzioni di Linktree, così chi lo usa trova tutto anche in DonkeyTap. Non si usa Linktree e non si rifà una pagina Linktree reale.

## Cosa c'è

| Codice | Funzione | Piano | Dove |
| --- | --- | --- | --- |
| L1 | Cartelle: un'icona che si apre sopra la schermata con fino a 12 icone dentro (un solo livello) | Gratis | tipo `folder`, `tiles.parent_id`; `FolderTile` in `src/components/phone-screen/t7-parts.tsx` |
| L2 | Icone in evidenza: grande (2×2) o che pulsa piano, ferma con «riduci movimento»; al massimo 2 per pagina | Gratis | `tiles.highlight`; `layoutPages` in `src/lib/screen/pages.ts` |
| L3 | Video e musica: YouTube (senza cookie), Vimeo, Spotify, SoundCloud, TikTok, Calendly; il lettore si carica solo aprendo l'icona | Gratis | tipo `embed`, `src/lib/tiles/embed.ts`, `public.is_valid_embed` |
| L4 | Avvisi (18+ o contenuto sensibile) sulla pagina o su un'icona; codice su una sola icona (link, file, video) | Gratis | `profiles.content_warning`, `tiles.content_warning`; `tile_pins`, `set_tile_pin`, `reveal_tile`, `POST /api/tile-pin` |
| L5 | Icone programmate: date di inizio e fine nel fuso dell'organizzazione | Pro (modulo `scheduled_tiles`) | `tiles.show_from/show_until`, filtro in `screen_payload` |
| L12 | Importa da Linktree: si incolla `linktr.ee/nome`, si scelgono le icone, si conferma. Il link si può scrivere già nella registrazione (`/crea`) e in «Nuova pagina» (decisione di Eros del 2026-12-25): appena creata la pagina si apre `/importa?da=…` e la lettura parte da sola | Gratis | `/app/p/{id}/importa`, `src/lib/editor/linktree.ts`, `src/app/app/import-actions.ts`, campo `linktree` nel cookie `dt_signup` |

Rimandati: L6 (dominio personale) e L7 (pixel con consenso). Il modulo contatti dei titolari (icona Modulo) non esiste ancora: tappa successiva.

## Regole

- L'indirizzo di un'icona col codice non arriva mai al browser prima del codice giusto: `screen_payload` le manda con la configurazione vuota; i tentativi sbagliati usano gli stessi limiti del PIN della casa (`pin_attempts`).
- Una pagina con avviso «18+» ha `noindex`; le schede con codice o avviso anche.
- L'importazione legge solo `https://linktr.ee/{nome}` (8 secondi, 3 MB, 20 letture all'ora per utente con `note_import_attempt`); al massimo 30 icone; il server ricontrolla ogni icona scelta. Codici e date di Linktree non si copiano.
- Un'icona dentro una cartella non può essere grande né stare nella barra (vincolo `tiles_child_plain`).

## Prova dal telefono

1. Apri https://prova.donkeytap.com/creator-esempio (pagina d'esempio, dati inventati).
2. In alto a sinistra «Ultimo video» è grande; «Prenota una call» pulsa piano.
3. Tocca «Social»: si apre la cartella con 5 icone; chiudi con la X.
4. Tocca «Ultimo video»: il video parte dentro la pagina.
5. Tocca «Contenuti riservati»: scrivi `esempio2027` e tocca Apri.
6. Tocca «Dietro le quinte»: compare l'avviso; prova sia «Torna indietro» sia «Continua».
7. Nell'editor, su una tua pagina di prova: Icone → «Importa da Linktree», incolla `linktr.ee/linktree`, conferma.
8. Sempre in Icone: Aggiungi → Cartella; poi apri la cartella e «Aggiungi» un link con un codice.
