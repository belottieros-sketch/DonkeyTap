# T6.1 — Modalità titolare

Approvato da Eros il 2026-12-22 (spunto: app di biglietti digitali con tasto centrale, «Per iniziare 4/8», interruttori sulle icone).

## Cosa fa

1. **Tasto centrale nella barra**, solo per titolare e collaboratori: cerchio rialzato con il logo (o le iniziali). La schermata pubblica resta uguale per tutti e in cache: il tasto si chiede dopo il caricamento (`/api/owner`), solo se il browser ha una sessione Supabase.
2. **Pannello**: «Per iniziare x/8» con barra a segmenti (sparisce a 8/8), numeri degli ultimi 7 giorni, scorciatoie Modifica la pagina, Icone, Statistiche, QR da stampare, Le mie pagine.
3. **Per iniziare** (calcolato dai dati, `public.owner_panel`): logo, descrizione, almeno 4 icone visibili, un contatto nella barra, Wi-Fi (casa) / link (persona) / orari (gli altri), pagina pubblicata, QR scaricato (`qr_codes.downloaded_at`, `mark_qr_downloaded`), prima scansione.
4. **Interruttore** al posto dell'occhio in Icone (`.ed-switch`, `role="switch"`).
5. **Le mie pagine** in Rubrica e Account per chi è membro di un'organizzazione.

## Dove

| Cosa | File |
| --- | --- |
| Database | `supabase/migrations/20261230100000_t61_owner_panel.sql` |
| API | `src/app/api/owner/route.ts` (204 a chi non è membro, `no-store`) |
| Tasto e pannello | `src/components/phone-screen/owner-slot.tsx`, voci in `src/lib/owner.ts` |
| Test | `tests/db/t61-owner-panel.rls.test.ts` (due account), `tests/unit/owner.test.ts`, `tests/e2e/owner.spec.ts` |

## Da sapere

- Con i sottodomini (`{slug}.donkeytap.com` e `app.donkeytap.com`) la sessione dovrà valere su tutto il dominio (cookie su `.donkeytap.com`), altrimenti il tasto non compare: va nel piano del dominio.
- Il catalogo dei link a griglia con ricerca è nel T7 (Linktree).

## Prova dal telefono

1. Entra in DonkeyTap (`/app`) con il tuo account.
2. Apri la tua pagina pubblica, per esempio `/p/casa-pinco`: al centro della barra c'è il cerchio con il logo o le iniziali.
3. Toccalo: «Per iniziare», numeri della settimana, scorciatoie. Tocca «Per iniziare» per vedere l'elenco, poi una voce: porta al punto giusto dell'editor.
4. In incognito la stessa pagina ha la barra di sempre, senza cerchio.
5. In Icone, l'interruttore accende e spegne un'icona.
6. In `/rubrica` compare «Le mie pagine».
