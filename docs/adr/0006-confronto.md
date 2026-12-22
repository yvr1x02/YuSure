# ADR-0006 — Confronto con la scansione precedente

**Stato:** accettato
**Data:** 2026-12-22

## Contesto

M10 dice al titolare cosa è cambiato dall'ultima scansione. Non ci sono account (ADR-0003), i link dei report non sono indovinabili, e una parte delle misure cambia da sola: Lighthouse sulla stessa pagina dà ogni volta un punteggio un po' diverso.

## Decisione

- **Con cosa si confronta:** l'ultima scansione **completa** (`done`) della stessa pagina, cioè con la stessa chiave della cache (dominio e percorso), fatta prima di questa. Chi l'ha chiesta non conta.
- **Il link del report precedente non si mostra**, né compare nell'HTML: appartiene a chi l'ha fatto. Si mostrano la data e le differenze, che riguardano solo ciò che il sito espone a tutti.
- **Si calcola quando il report si apre.** Nessun dato in più salvato e nessuna migrazione; vale anche per i report già fatti. I fotogrammi del caricamento, che sono la parte più pesante, non si leggono.
- **Si dice solo ciò che entrambe le scansioni hanno misurato allo stesso modo:**
  - un controllo non verificato in una delle due, o che allora non c'era, non conta;
  - i punteggi si confrontano solo con la stessa versione del catalogo e mai se parziali;
  - la Performance conta da **10 punti** in su, il totale da **3** (10 punti per il suo peso del 25% fanno 2,5). Sono soglie nostre, prudenti: meglio tacere un piccolo miglioramento che inventarne uno;
  - i tempi (LCP, CLS, INP, TBT) contano solo se in entrambe vengono da utenti reali; i suggerimenti di velocità mai;
  - una pagina di errore, o la versione http contro quella https, non si confronta.
- **Chi entra:** i servizi si riconoscono dal nome di Lighthouse. Se uno dei due elenchi manca o è tagliato a 40, non si dice nulla. Il report avverte che un servizio può non collegarsi a ogni visita.
- **Nessun cambiamento è una risposta:** il report lo dice, con la data.

## Conseguenze

- Una pagina di cui esiste solo questa scansione non ha la sezione.
- L'immagine della casa dipende anche dalla scansione precedente, che non cambia più: resta valida la cache di un anno.
- La stessa logica servirà agli avvisi, se si faranno.

## Alternative scartate

- **Salvare le differenze con il report:** fisserebbe regole e soglie al giorno della scansione, e una correzione non varrebbe per i report vecchi.
- **Uno storico pubblico per dominio:** mostrerebbe quando e quante volte un sito è stato controllato, anche da altri.
