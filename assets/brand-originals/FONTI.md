# Loghi ufficiali non presenti in Simple Icons

File originali, non modificati, scaricati il 2026-12-18 dalle fonti dei marchi.
Prima dell'uso nella schermata pubblica vanno rilette le linee guida del marchio.

| File | Marchio | Fonte | Note |
| --- | --- | --- | --- |
| `linkedin-in-bug.png`, `linkedin-in-bug-white.png` | LinkedIn | kit ufficiale `in-logo.zip` da https://brand.linkedin.com/downloads | Solo PNG nel kit. Il simbolo "in" non va ridisegnato né ricolorato. |
| `slack-mark.svg` | Slack | logo servito da slack.com (`a.slack-edge.com/.../logo.svg`) | Simbolo a 4 colori. Il portale del marchio (brand.slackhq.com) non risponde più: linee guida da verificare in https://slack.com/terms-of-service/slack-brand |
| `eventbrite-mark.svg` | Eventbrite | icona ufficiale del sito eventbrite.com (`safari-pinned-tab.svg`) | Simbolo "e" in un solo colore. |

## Non ottenuti

| Marchio | Motivo |
| --- | --- |
| Amazon | L'uso del logo richiede un'autorizzazione di Amazon (o i badge del programma Affiliazione). |
| TheFork | Il sito blocca il download automatico (403). Il kit è disponibile ai ristoranti partner in TheFork Manager. |
| Babbel, Yandex Music, Ask.fm, Trovo | Nessun file ufficiale scaricabile dalle loro pagine pubbliche (siti non raggiungibili o senza kit stampa). |
| Skype | Servizio chiuso nel 2025: tolto dal catalogo. |

## Google (aggiunti il 2026-12-18)

- `google-g.png` (200 × 204): https://developers.google.com/static/identity/images/g-logo.png, risorse ufficiali di Google per il pulsante di accesso.
- `google-maps-192.png` e `gmail-192.png` (192 × 192): icone di prodotto ufficiali da https://www.gstatic.com/images/branding/product/2x/ (`maps_96dp.png`, `gmail_2020q4_96dp.png`). Bastano per icone fino a 96 px; per misure più grandi serve l'SVG dal kit di Google.

## TheFork (arrivato il 2026-12-18)

- `thefork.png` (512 × 466, fondo trasparente, verde #589442): fornito da Eros. Fonte da indicare (pagina da cui è stato scaricato).

## Amazon (arrivato il 2026-12-18, solo per l'anteprima)

- `amazon-225.png` (225 × 225, fondo trasparente): fornito da Eros, scaricato gratis da un sito pubblico (non dal kit Amazon). Misura bassa, tipica delle miniature dei motori di ricerca: non è un file del kit ufficiale.
- **Non usarlo nel prodotto** finché non c'è il permesso scritto di Amazon e il file ufficiale (Trademark Usage Guidelines). Fino ad allora: icona generica.

- Scaricare gratis un logo non dà il diritto di usare il marchio: per Amazon serve comunque il permesso scritto.

## OnlyFans (arrivato il 2026-12-18)

- `onlyfans-social-icon-circle-blue.psd` (400 × 400, cerchio azzurro #00aeef con il simbolo bianco): file ufficiale "OnlyFans_Social_Icon_Circle_Blue_HC" fornito da Eros. `onlyfans-circle-400.png` è la stessa immagine esportata in PNG senza modifiche (`npm run brand:icons` la copia in `public/brand/onlyfans.png`).
- Nell'app il cerchio sta su un fondo dello stesso azzurro, così si vede come l'icona dell'app. Fonte da indicare (pagina del kit da cui è stato scaricato).
- `instagram-glyph-gradient.png` (1000 × 1000): glifo di Instagram a gradiente, come nel kit ufficiale di Meta (https://about.meta.com/brand/resources/instagram/); fornito da Eros il 2026-12-21. `npm run brand:icons` toglie il bordo trasparente, ritaglia il 3% per lato e scrive `public/brand/instagram.webp` (180 px). Se arriva l'SVG dal kit, sostituirlo qui.

## Favicon: cuscino con l'asino (2026-12-26)

- `cuscino-asino.jpg`: file originale di Eros (testa d'asino stampata su un cuscino).
- `cuscino-asino-trasparente.png`: lo stesso cuscino con l'asino, senza lo sfondo bianco né l'ombra (scelta di Eros: il cuscino intero, non solo l'asino). Il bordo del cuscino è stato seguito sulla foto; nulla è ridisegnato.
- Da qui `src/app/favicon.ico` (16, 32, 48 px) e `src/app/icon.png` (192 px), che Next.js mette in tutte le pagine.
