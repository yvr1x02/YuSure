# ADR-0005 — "Chi entra": i servizi di altre aziende

**Stato:** accettato
**Data:** 2026-12-22

## Contesto

M9 aggiunge al report i servizi di altre aziende che la pagina chiama quando si apre. Servono nome, tipo, domini, peso e ordine di arrivo, senza uscire dalle regole di ADR-0002 (solo controlli passivi) e ADR-0003 (si salvano solo i risultati).

## La prova

Il 2026-12-22, con la chiave del progetto, tre chiamate a PageSpeed Insights per mobile (Lighthouse 13.9.0):

| Sito | Entità | Servizi esterni | Richieste | Senza categoria |
|---|---|---|---|---|
| `www.ansa.it` | 17 | 16 | 187 | 7 |
| `www.osteriafrancescana.it` | 6 | 5 | 64 | 0 |
| `yusure.vercel.app` | 1 | 0 | 16 | — |

Ci sono nomi, categorie, domini, pesi e l'orario di ogni richiesta. Le risposte ridotte sono in `src/lib/checks/pagespeed-fixtures/visitors-*.json`.

## Decisione

- **I dati vengono dalla risposta di PageSpeed che YuSure riceve già:** `entities`, `third-parties-insight` e `network-requests`. Nessuna richiesta in più, né a Google né al sito, e nessun browser nostro.
- **È un'informazione, non un controllo:** niente esito, niente peso, nessun effetto sul punteggio. `CATALOG_VERSION` resta 3.
- **Si salva** in `checks.pagespeed.visitors`, senza migrazioni: nome, categoria di Lighthouse, al massimo 5 domini, arrivo in millisecondi, byte. Al massimo 40 servizi.
- **Mai gli indirizzi completi:** percorsi e query possono contenere identificativi. Su `www.ansa.it` un servizio usa anche un sottodominio diverso a ogni visita: un'etichetta di almeno 24 lettere e cifre diventa `*`.
- **La famiglia** (Fornitore, Portiere…) si calcola quando il report si apre, dalla categoria salvata, così una correzione vale anche per i report vecchi (ADR-0003). Dove la categoria manca o porta fuori strada vale un elenco nel catalogo (`VISITOR_NAMES`), solo con servizi di cui il mestiere è certo.
- **Se Lighthouse non dà le entità**, la sezione non c'è. Se PageSpeed non riesce, il report scrive "Non verificato" con il motivo: un elenco vuoto sembrerebbe una buona notizia.

## Cosa il report non dice

- **"Senza consenso" o "viola il GDPR".** Lighthouse non clicca nulla, quindi si può dire "prima di qualsiasi clic". Il resto dipende da cose che YuSure non vede.
- **Quanti cookie.** L'audit `third-party-cookies` riporta solo quelli segnalati da Chrome.
- **Chi ha fatto entrare chi.** Non si ricostruisce con certezza.
- **Tempi da telefono.** Gli orari sono quelli della prova di Google, non della rete lenta simulata per il punteggio.

## Conseguenze

- Per 24 ore dopo il rilascio la cache può riaprire un report senza "Chi entra".
- Se Google toglie questi campi dall'API, la sezione sparisce dai report nuovi senza altri effetti.
- Un secondo dominio dello stesso sito può comparire fra gli "Sconosciuti": il testo lo dice.

## Alternative scartate

- **Un browser nostro (Playwright su Vercel o altrove):** permetterebbe il confronto prima e dopo il consenso, ma vuol dire aprire pagine altrui, cliccare e gestire un'infrastruttura in più.
- **Leggere script e iframe dall'HTML:** YuSure lo scarica già, ma vedrebbe solo i servizi scritti nella pagina, non quelli aggiunti da altri script.
