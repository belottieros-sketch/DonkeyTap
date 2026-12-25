# Testi del sito da far rivedere a un madrelingua (fase 4)

Le traduzioni del sito le ha scritte Claude, adattate e non parola per parola, e sono online dal momento della pubblicazione (decisione di Eros del 2026-12-24: «pubblico e segno»). Vanno riviste da un madrelingua quando possibile.

## Dove sono

| Cosa | File |
| --- | --- |
| Testi delle pagine del sito | `messages/{en,es,de,ru}.json`, sezione `site` |
| Esempi inventati del telefono | `src/lib/site/demo-i18n.ts` |
| Indirizzi tradotti | `src/lib/site/routes.ts` (cambiarli dopo la pubblicazione rompe i link: chiedere prima) |

## Da controllare per primi

| Lingua | Punto | Perché |
| --- | --- | --- |
| tutte | titolo della home e frase sotto | sono i testi più visti e finiscono nelle immagini dei link condivisi |
| es | «tú» invece di «usted» | scelta di tono: informale, come molte startup spagnole |
| es | «prescriptores» per i segnalatori | termine commerciale, da confermare |
| de | «Sie» invece di «du» | scelta di tono: formale, adatto anche alla Svizzera |
| de | «Empfehler» per i segnalatori | parola poco comune, forse meglio «Tippgeber» |
| de | «Impressum» per le note legali | in Germania e Svizzera ha regole precise: lo deciderà il professionista |
| ru | indirizzi in lettere latine (`/ru/ceny`) | si scrivono e si condividono meglio, da confermare |
| ru | «рекомендатели» per i segnalatori | parola rara, forse meglio «партнёры-рекомендатели» o «реферальные партнёры» |
| ru | «Аренда жилья» per case vacanza | da confermare rispetto a «Жильё для отдыха» |
| tutte | modulo «Scrivici» della pagina Contatti (fase 5, 2026-12-25) | testi nuovi, scritti senza madrelingua |
| en | inglese britannico («holiday rentals», «colour») | scelta per l'Europa |

## Cosa non è tradotto

- Account, accesso, editor, privacy, cookie e contratto erano già in 5 lingue prima della fase 4: non sono stati toccati.
- I testi legali sono segnaposto: li scrive un professionista.

## Controllo della fase 6 (2026-12-25)

- Controllo automatico su tutte le chiavi: nessuna traduzione mancante, segnaposto (`{count}`…) uguali in 5 lingue, nessun testo del sito rimasto in italiano, russo sempre in cirillico, tedesco del sito sempre con «Sie», spagnolo sempre con «tú».
- Corretta la frase sotto il titolo della home in inglese («Anyone who scans your QR code…») e in russo («Отсканировав ваш QR-код, клиент видит…»): erano comprensibili ma poco naturali.
- **Tedesco tutto con «Sie»** (decisione di Eros del 2026-12-25): accesso, editor, rubrica, schermata pubblica ed email usavano ancora «du» (circa 150 testi in `messages/de.json`). Ora tutto usa la forma di cortesia; le frasi neutre («Bitte erneut versuchen») restano. Anche i testi d'esempio della guida della casa e la descrizione del modulo «Ohne Branding» nel database (migrazione `…_german_formal.sql`): valgono per le pagine nuove, quelle già create non cambiano.
- L'email del codice d'accesso (`supabase/templates/codice-accesso.html`) ora ha il verde DonkeyTap e il tedesco con «Ihr». Su Supabase online il modello si cambia solo dal pannello (Authentication → Emails → Magic Link): va incollato a mano nei progetti `donkeytap` e `donkeytap-prova`.
