# DonkeyTap: pacchetto di partenza per Claude Code

Questa cartella è già il progetto: aprila così com'è in Claude Code.

## Cosa contiene

| File | A cosa serve |
| --- | --- |
| `CLAUDE.md` | Istruzioni che Claude Code legge a ogni sessione: principi, tecnologie, regole, tappe, decisioni prese |
| `docs/SPEC.md` | Specifiche complete, la fonte di verità per lo sviluppo |
| `docs/ANALISI-MERCATO.md` | Analisi di mercato su Adeje e Tenerife Sud, come riferimento |
| `PRIMO-MESSAGGIO.txt` | Il testo da incollare in Claude Code alla prima sessione |
| `LEGGIMI.md` | Questo file |

Le specifiche e l'analisi sono una copia del 1 dicembre 2026. Se modifichi i documenti online, esportali di nuovo in Markdown e sostituisci i file in `docs/`.

## Come partire

1. Estrai lo zip e metti la cartella `DonkeyTap` dove tieni i tuoi progetti.
2. Apri il terminale nella cartella e avvia Claude Code con il comando `claude`.
3. Incolla il contenuto di `PRIMO-MESSAGGIO.txt`.
4. Claude Code non scrive codice: riassume, segnala i dubbi e propone struttura, dati e piano della tappa T0.
5. Leggi la proposta, rispondi alle domande e dai l'ok solo quando ti convince.
6. Procedi una tappa alla volta. Prova ogni tappa dal telefono prima di passare alla successiva.

## Cosa serve prima di T0

- Un account GitHub, per salvare il codice.
- Un account Supabase (piano gratuito per lo sviluppo, regione UE).
- Un account Vercel (piano gratuito per le prove).
- I domini (donkeytap.com e donkeytap.ch) non servono subito: si comprano prima della prima stampa dei QR, da un registrar che permetta di cambiare i nameserver, quindi non Cloudflare.

## Cose da non fare

- Non incollare chiavi segrete nella chat né nei file del progetto: vanno solo nelle variabili d'ambiente.
- Non stampare QR finché il dominio definitivo non è comprato e collegato.
- Non far saltare le tappe: le prime tre costruiscono le basi su cui poggia tutto il resto.
