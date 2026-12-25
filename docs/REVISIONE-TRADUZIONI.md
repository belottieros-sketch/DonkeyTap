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
