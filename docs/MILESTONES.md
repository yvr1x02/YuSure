# MILESTONES — YuSure v1

Si lavora su **una milestone alla volta**: quella segnata come attiva. Ogni milestone termina con qualcosa che funziona e si può provare online. Ogni milestone si sviluppa su un branch `mN` e si chiude con una PR verso `main`.

**Regole per ogni milestone:**
- ogni nuova pagina entra nel controllo di accessibilità con axe (WCAG 2.2 AA) nello stesso commit che la aggiunge;
- ogni controllo nuovo ha test unitari sui casi ok, attenzione, problema e non verificato.

**Milestone attiva:** M10. La v1 è completa (M7 chiusa il 2026-12-03); di M8 e M9 restano le verifiche dopo il merge. Il resto del seguito è in "Dopo la v1".

## M0 — Fondamenta (completata il 2026-11-25)

- Progetto Next.js con TypeScript, Tailwind CSS v4 e lint (ADR-0001). Nome del pacchetto `yusure`.
- Vitest e Playwright configurati, con un test di esempio ciascuno e il controllo axe.
- `.gitignore` e `.env.example`.
- **Direzione visiva** in `docs/DESIGN.md`, ripresa dalla sezione Browse del portfolio: palette, font, tipografia, aspetto di un risultato del report. Approvata prima di scrivere i componenti.
- Layout di base, Home con il campo (ancora senza scansione) e pagina "Come funziona" con il testo di ADR-0002.
- Progetto Neon (piano Free, Francoforte) e progetto Vercel, con pubblicazione a ogni push e `DATABASE_URL` nelle variabili d'ambiente.
- Verifiche di ADR-0003: `after()` su Vercel e durata massima delle funzioni.
- Comandi compilati nel `CLAUDE.md`.

**Da verificare dopo il merge di M0:**
- L'indirizzo di produzione è pubblico, raggiungibile senza accesso a Vercel. Le anteprime protette vanno bene, la produzione no. *Verificato il 2026-11-25 dopo il merge della PR #1: `https://yusure.vercel.app/` e `/come-funziona` rispondono senza accesso; l'anteprima di `m0` rimanda al login.*
- Il deploy di produzione usa Node 22: la PR #1 è stata costruita con `engines.node` `>=22.12.0`, cioè con l'ultima versione disponibile; `22.x` arriva con la seconda PR di M0. *Verificato il 2026-11-25: il deploy di produzione della PR #3 è costruito con Node 22.x (`Node.js version changed from "26.x" to "22.x"`), ma con un avviso perché le impostazioni del progetto Vercel dicevano 26.x; portate a 22.x, il primo deploy di `m1` (`77919b2`) ha il log senza avvisi su engines.*

## M1 — Richieste sicure e primi controlli (completata il 2026-11-25)

- Modulo di richiesta sicura (ADR-0002), con tutti i test dei casi difficili.
- Normalizzazione dell'indirizzo inserito.
- Controlli: HTTPS, redirect da `http`, certificato e scadenza.
- Catalogo dei controlli: struttura dei testi per il titolare, dettagli tecnici, gravità e peso.
- Report mostrato subito dopo la scansione, senza salvataggio.
- Decidere `cacheComponents` e `partialPrefetching` con una prova, registrando la scelta in un ADR.
- Scansioni attive solo dove `SCAN_ENABLED` è `true`: Preview sì, Production no fino a M3.

**Da verificare dopo il merge di M1:**
- In produzione la Home mostra "YuSure è in costruzione" senza il form, e la Server Action rifiuta le richieste: `SCAN_ENABLED` non è impostata per Production. *Verificato il 2026-11-26: il deploy di produzione è quello della merge della PR #5 (`494d09b`); `https://yusure.vercel.app/` ha la frase "in costruzione" e nessun `<form>` né `<input>`; una chiamata diretta alla Server Action `scan` (ID letto dal JavaScript pubblico) con `example.com` risponde `{"status":"error","message":"YuSure è in costruzione: le scansioni arrivano a breve."}`.*
- In anteprima, con `SCAN_ENABLED=true` per Preview, una scansione vera da Vercel (fra1) completa i quattro controlli. *Parziale il 2026-11-26: sull'anteprima di `8a08417` l'utente ha completato una scansione fino al report (link `#check-httpRedirect` del riepilogo "Da sistemare subito"); il dettaglio dei singoli controlli non è stato registrato.*

## M2 — Sicurezza completa e punteggio (completata il 2026-11-26)

- Header di sicurezza, cookie, versioni esposte, contenuto misto (con cheerio).
- Calcolo dei punteggi (SPEC, "Punteggio") in funzioni pure testate.
- Report completo per la sezione Sicurezza: riepilogo "Da sistemare subito", dettagli tecnici apribili.
- I controlli sulla pagina usano la versione `http://` quando `https` non risponde o il certificato non è valido, con una nota nel report (SPEC, regole comuni).
- GitHub Action che a ogni push e a ogni PR esegue lint, typecheck, test unitari ed e2e.
- Istruzioni per impostare la protezione di `main` (si entra solo con una PR e i controlli verdi); la imposta l'utente su GitHub.

**Da verificare dopo il merge di M2:**
- La CI parte sul push in `main` della merge e finisce verde. *Verificato il 2026-11-26: run del push di `5cf113a` (merge della PR #6) verde, job `checks` in 60 s.*
- Protezione di `main` impostata seguendo il README: un `git push` diretto su `main` viene rifiutato. *Verificato il 2026-11-26 dalle API, non con un push: ruleset `main` (id 28153949) creato via API secondo il README, enforcement `active`, bypass list vuota; `GET rules/branches/main` restituisce `deletion`, `pull_request` (0 approvazioni), `required_status_checks` (`checks` da GitHub Actions, branch aggiornato) e `non_fast_forward`, con `current_user_can_bypass: never`. Il push diretto non è stato provato, per non rischiare di modificare `main`.*
- In produzione la Home resta "in costruzione" e la Server Action rifiuta le richieste (`SCAN_ENABLED` spenta fino a M3). *Verificato il 2026-11-26 sul deploy di `5cf113a`: frase "in costruzione", nessun `<form>` né `<input>`; la Server Action `scan`, chiamata direttamente con `example.com`, risponde "YuSure è in costruzione: le scansioni arrivano a breve."*

## M3 — Salvataggio, link e limiti (completata il 2026-11-26)

- Driver Postgres: `pg`, `@types/pg` e `@vercel/functions` (ADR-0001). La prova di avvio a freddo non è stata completata; la scelta segue le raccomandazioni di Neon e Vercel per Fluid compute.
- Tabelle `scans` e `scan_requests` con migrazioni (ADR-0003).
- Pagina `/report/[id]`, "Copia link", cache di 24 ore e "Rifai la scansione".
- Limite per IP e tetto globale, IP come hash con sale.
- Cancellazione degli hash scaduti a ogni scansione, più il cron giornaliero come rete di sicurezza: cancellazione entro 48 ore (ADR-0003).
- Accendere le scansioni in produzione: `SCAN_ENABLED=true` per Production su Vercel e nuovo deploy, solo dopo che limite per IP e tetto globale sono attivi e verificati.
- Decisioni del 2026-11-26, all'avvio di M3:
  - Connessione chiusa dal sito prima di qualsiasi risposta https (`connection_reset`): "Il sito risponde in HTTPS" è un problema se http sullo stesso host risponde, altrimenti non verificato; il timeout resta non verificato (SPEC).
  - La regola ESLint su cheerio e undici copre anche gli `import()` dinamici.
  - Database e migrazioni (ADR-0001): SQL a mano con un runner nostro in `.mjs`; un branch Neon per Production, Preview e Development, con `DATABASE_URL` e `DATABASE_URL_UNPOOLED` per ambiente; Postgres in Docker in locale e in CI. Nessuna migrazione prima che l'utente confermi che i branch Neon sono pronti.
  - Report, cache e limiti (ADR-0003): chiave della cache dominio più percorso; punteggi salvati alla scansione e frasi calcolate alla visualizzazione; 5 all'ora per IP e 100 al giorno in totale, con il limite per IP sotto `pg_advisory_xact_lock`; righe di `scan_requests` cancellate dopo 2 ore; cron protetto da `CRON_SECRET`; `noindex` sui report; `IP_HASH_SECRET` obbligatoria.
  - SPEC: sezione "Limiti noti", con gli `url(http://…)` nel CSS.
  - Header di sicurezza di YuSure in `next.config.ts`: `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options` e una CSP fissa, senza nonce (le pagine restano statiche, ADR-0004 non cambia), con la toolbar di Vercel permessa solo in anteprima.
  - Copertura minima del punteggio: se i controlli verificati pesano meno di metà della sezione, niente punteggio né giudizio; stessa regola per il totale (SPEC, "Punteggio").

**Verifiche del 2026-11-26 sulla prima parte di M3 (PR #7, merge `bd99242`):**
- Anteprima di `8a08417`, prova dell'utente: la toolbar di Vercel si carica e apre i commenti, nessun errore CSP in console, l'header `Content-Security-Policy` è quello previsto per Preview (con `https://vercel.live`).
- La PR #7, dopo il rebase su `main`, mostra solo i 6 commit di M3 e 18 file; CI verde su `8a08417` (71 s) e sul push in `main` di `bd99242` (64 s).
- Produzione, deploy di `bd99242`: `/` e `/come-funziona` mandano CSP, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy` e `X-Frame-Options`; la CSP non contiene `vercel.live` e la toolbar non c'è; la Home resta "in costruzione" e la Server Action rifiuta le richieste.
- Branch `m2` e `m3` cancellati dopo il merge, in locale e su GitHub.

**Verifiche del 2026-11-26 sulla seconda parte di M3 (branch `m3`):**
- In locale, Postgres 18.7 in un container: lint e typecheck puliti; Vitest 378 su 378 con `TEST_DATABASE_URL`, 369 più 9 saltati senza; e2e 25 su 25 (axe sui report e sul 404, `X-Robots-Tag`, Home → report dalla cache, "Copia link"); build con `/report/[id]` in Partial Prerender. Senza `pg_advisory_xact_lock` il test con 8 richieste parallele fallisce: il lock serve e il test lo copre.
- CI su GitHub (`workflow_dispatch` su `34b111f`, run 45838648130): verde in 82 s, con i test sul database eseguiti sul service Postgres 18 (378 su 378, nessuno saltato).
- Variabili su Vercel controllate dalle API (nomi, ambiti e tipi, non i valori): `DATABASE_URL`, `DATABASE_URL_UNPOOLED`, `IP_HASH_SECRET` e `CRON_SECRET` Sensitive in Production e Preview; `SCAN_ENABLED=true` per tutti i branch di Preview.
- Migrazioni (`001_scans.sql`) applicate sui branch Neon dev, preview e production; su ognuno tabelle `scans`, `scan_requests`, `schema_migrations` e i 5 indici, Postgres 18.7; la seconda esecuzione non applica nulla.
- Anteprima di `34b111f` (fra1, database preview, `SCAN_LIMIT_DAILY=4` temporanea solo per `m3`):
  - `x-real-ip` e `x-forwarded-for` falsi e diversi a ogni richiesta: tre scansioni, un solo hash (ADR-0003);
  - report salvato (`example.com/4`: catalogo v1, 13 risultati, punteggio sicurezza 79) e aperto dal link in una sessione nuova, con `X-Robots-Tag: noindex`; un id inesistente mostra "Report non trovato" (200 con `noindex`, ADR-0003);
  - cache: `http://www.example.com/1/?da=mail` apre il report di `example.com/1`, senza contare la richiesta;
  - tetto globale: la quinta scansione è rifiutata ("per oggi"), senza salvare né contare;
  - limite per IP: con il tetto libero, la quinta richiesta passa e la sesta è rifiutata ("per un'ora");
  - nei log dell'anteprima nessun errore dell'app, solo l'avviso SSL di `pg` (ADR-0001).
- Pulizia dopo la prova: report e richieste di prova cancellati dal database preview; `SCAN_LIMIT_DAILY`, i due deploy di prova con il link di condivisione e `.env.preview.local` cancellati dall'utente.

**Da verificare dopo il merge di M3:**
- La CI parte sul push in `main` della merge e finisce verde. *Verificato il 2026-11-26: run 45848146899 del push di `b94442f` (merge della PR #8) verde in 86 s, e2e 25 su 25.*
- Produzione con le scansioni ancora spente: Home "in costruzione", `/report/<id inesistente>` con `noindex`, header di sicurezza. *Verificato il 2026-11-26 sul deploy di `b94442f` (`yusure.vercel.app`, fra1):*
  - *`/`: 200, "in costruzione", nessun `<form>`; `/come-funziona`: 200;*
  - *su tutte le pagine CSP con `frame-ancestors 'none'` e senza `vercel.live`, `X-Content-Type-Options`, `Referrer-Policy`, `Permissions-Policy`, `X-Frame-Options` e HSTS;*
  - *`/report/AAAAAAAAAAAAAAAAAAAAAA` (id valido, quindi una query vera sul database production) e `/report/sconosciuto` (id non valido, nessuna query): 200, "Report non trovato", `X-Robots-Tag: noindex` e meta `noindex` (ADR-0003);*
  - *`/api/cron/pulizia` senza segreto o con un segreto sbagliato: 401.*
  - *La Server Action non è stata chiamata direttamente: con il form spento la Home non contiene il riferimento all'azione; il rifiuto resta coperto dai test unitari.*
- Dopo `SCAN_ENABLED=true` in Production e il nuovo deploy: una scansione dell'utente salvata nel database production e la richiesta contata in `scan_requests`. *Verificato il 2026-11-26 dall'utente: scansioni in produzione di `yusure.vercel.app`, `anime-tracker-three.vercel.app` e `gemmahandmade.it`, report aperti; dal SQL Editor di Neon sul branch production, in `scans` le tre righe con quelle `cache_key` e in `scan_requests` 3 righe. Non ricontrollato da Claude.*

## M4 — SEO e accessibilità dall'HTML (completata il 2026-11-26)

- Controlli SEO della SPEC, compresi `robots.txt` e `sitemap.xml`.
- Controlli di accessibilità dall'HTML.
- Decisioni del 2026-11-26 (regole in SPEC, "SEO", "Accessibilità", "Pagine costruite nel browser" e "Punteggio"):
  - Sistemazioni da M3: "Come funziona" senza "in costruzione", con i controlli che non ci sono ancora segnati "(in arrivo)" (velocità e contrasto fino a M5); tabella di ADR-0003 allineata allo schema reale; nota sui report fatti con un catalogo precedente.
  - Pesi SEO (sitemap 3 e `robots.txt` 11 come ribilanciamento proposto da Claude, approvato) e di accessibilità; immagini senza `alt` e link senza nome: 1–2 attenzione, da 3 problema; un campo senza etichetta: problema.
  - `robots.txt`: 5xx problema, 4xx come mancante, 429 non verificato, blocco totale problema; regole di Google per gruppi e nomi dei crawler. Sitemap: la prima indicata in `robots.txt`, altrimenti `/sitemap.xml`.
  - Pagine costruite nel browser riconosciute (contenitore dell'app vuoto, script, meno di 200 caratteri di testo): controlli sul contenuto non verificati.
  - Etichetta "Consigliato" per le attenzioni di peso fino a 3, uguale in tutte le sezioni; più `h1` è un consigliato con peso suo.
  - Con `noindex` o un `robots.txt` che blocca tutto, la SEO non supera 40, con una frase nel report.
  - Catalogo dei controlli alla versione 2; documentazione anche da Google Search e ogp.me (deviazione dalla SPEC, proposta in M4).

**Verifiche del 2026-11-26 su M4 (branch `m4`):**
- In locale, Postgres 18 in un container, su `b98e9bc`: lint e typecheck puliti; Vitest 549 su 549; e2e 27 su 27 (axe sul report v2 e sul v1, sezioni SEO e Accessibilità, nota sul catalogo precedente); build con `/report/[id]` in Partial Prerender. I 14 link di documentazione nuovi rispondono 200.
- CI su GitHub (`workflow_dispatch`): verde su `0cce906` (run 45854128082) e su `0c8bd39` (run 45854723039, 544 unitari, 27 e2e). `b98e9bc` e il commit di chiusura si verificano con la PR.
- Anteprima di `0cce906` (fra1, database preview), scansioni dalla Home:
  - `yusure.vercel.app`: Sicurezza 100, SEO 80, Accessibilità 100; title corto, `robots.txt` assente, sitemap, canonical, Open Graph e JSON-LD mancanti (consigliati);
  - `anime-tracker-three.vercel.app`: Sicurezza 94, SEO 89, Accessibilità 100; `robots.txt` con `Disallow: /`, voluto dal progetto (con le regole di `b98e9bc` diventa un problema e la SEO non supera 40);
  - `gemmahandmade.it`: Sicurezza 83, SEO 100, Accessibilità 100; da http non porta a https, verificato con curl (`http://gemmahandmade.it/` risponde 200, senza redirect); HSTS assente;
  - dalla prova due difetti nei dettagli tecnici, corretti in `0c8bd39`: un `<br>` nell'h1 sparito ("Autunno2026") e "Immagini: 0, tutte con alt";
  - non provati su un sito reale: pagina costruita nel browser, campi senza etichetta, immagini senza `alt`, `robots.txt` in 5xx o 429 (solo test unitari);
  - nei log dell'anteprima nessun errore dell'app, solo l'avviso SSL di `pg` (ADR-0001).
- Pulizia dopo la prova, fatta dall'utente: deploy dell'anteprima con il link di condivisione cancellato, report di prova rimossi dal database preview.

**Da verificare dopo il merge di M4:**
- La CI sul push in `main` della merge finisce verde. *Verificato il 2026-11-30: run 45856637235 del push di `948bb92` (merge della PR #9) verde in 86 s, Vitest 549 su 549, e2e 27 su 27.*
- In produzione una scansione mostra le sezioni SEO e Accessibilità, e un report fatto prima di M4 la nota sul catalogo precedente. *Verificato il 2026-11-30 sul deploy di `948bb92` (`yusure.vercel.app`):*
  - *scansione dalla Home di `www.w3.org`, scelto perché mai analizzato in produzione: report nuovo (`/report/3QszJtsNaoQcAgdmNRqMuA`, analizzato alle 10:23 dello stesso giorno, non dalla cache) con Sicurezza 96, SEO 82 e Accessibilità 85; la pagina ha `X-Robots-Tag: noindex`;*
  - *i report del 2026-11-26 di `gemmahandmade.it` e `anime-tracker-three.vercel.app` (id dal database production, letti dall'utente) rispondono 200 con "Questo report è stato fatto con una versione precedente dei controlli" e senza le sezioni SEO e Accessibilità;*
  - *negli errori di runtime della produzione solo l'avviso SSL di `pg` (ADR-0001).*
- `/come-funziona` in produzione: velocità e contrasto "(in arrivo)", SEO e accessibilità senza. *Verificato il 2026-11-30: "(in arrivo)" compare solo dopo "Velocità" e dopo "il contrasto dei colori"; "Visibilità su Google" e le altre voci di accessibilità non lo hanno.*

## M5 — Performance con PageSpeed (completata il 2026-11-30)

- API key di PageSpeed (la crea l'utente) e verifica della quota per il tetto globale.
- Esecuzione in due tempi con `after()` e aggiornamento della pagina del report.
- Core Web Vitals, opportunità di miglioramento, punteggio e controlli di accessibilità di Lighthouse.
- ~~Togliere da "Come funziona" la riga "YuSure è in costruzione: le scansioni arrivano a breve".~~ Già fatto in M4: la frase resta solo nel messaggio della Server Action quando `SCAN_ENABLED` è spenta.
- Decisioni del 2026-11-30, all'avvio di M5:
  - Cache di 24 ore: si riusa solo un report della versione attuale del catalogo (ADR-0003), e non un report rimasto `running` oltre la durata massima della funzione (interrotta).
  - `maxDuration` esplicito sulle pagine che usano la Server Action di scansione, sopra i controlli propri più il timeout di PageSpeed ed entro il limite di Hobby (ADR-0003).
  - Accessibilità: media fra il punteggio di Lighthouse e quello dei controlli dall'HTML, con una riga nel report che lo spiega; se la pagina si costruisce nel browser e i controlli dall'HTML sono "non verificato", vale solo Lighthouse.
  - Core Web Vitals con le soglie di web.dev. Con i dati CrUX: LCP, CLS e INP dal campo (75° percentile), con la nota "dati di utenti reali". Senza: LCP e CLS dal laboratorio, INP "non verificato" (troppo poco traffico per avere dati reali) e al suo posto il TBT con le soglie di Lighthouse (200 / 600 ms), se la risposta reale lo conferma.
  - Opportunità di miglioramento: circa 8 frasi nel catalogo per le più frequenti, per le altre il titolo italiano di Lighthouse.
  - Audit di accessibilità di Lighthouse: il contrasto come controllo a sé, gli altri falliti in un unico controllo.
  - API key solo nell'header `X-goog-api-key`, mai nell'URL; in `.env.example` solo il nome `PAGESPEED_API_KEY`.
  - Quota di PageSpeed letta dall'utente nella console Google Cloud: 25.000 richieste al giorno e 30 al minuto; il tetto di 100 scansioni al giorno resta. Se PageSpeed risponde 429, i risultati che ne dipendono sono "non verificato" con il motivo "troppe richieste in questo momento, riprova tra un minuto".
- Decisioni prese durante M5 (2026-11-30; regole in SPEC, "Performance", "Accessibilità", "Report" e "Punteggio", e in ADR-0003):
  - Dati di utenti reali solo se il Chrome UX Report ha tutti e tre i tempi (LCP, CLS, INP), senza mescolarli con il laboratorio; i dati dell'intero sito (`origin_fallback`) valgono come reali, con una nota che dice chiaramente che riguardano tutto il sito e non questa pagina.
  - Contrasto e altri audit di accessibilità di Lighthouse: 1–2 attenzione, da 3 problema; non tolgono punti, conta il punteggio di Lighthouse.
  - Opportunità solo con un risparmio di tempo stimato (LCP, FCP o TBT), al massimo 3, come "Consigliato".
  - Punteggio totale calcolato all'apertura del report, non salvato.
  - La cache non riusa i report `partial`; la loro pagina offre subito "Rifai la scansione".
  - Pagine 4xx e 5xx: si misurano lo stesso, con un avviso in testa al report.
  - L'annuncio di Google sui dati del Chrome UX Report in PageSpeed è nella SPEC con la fonte (pagina "Get Started", aggiornata il 2025-08-28), senza una data di rimozione.
  - Fixture dei test da risposte reali ridotte: `anime-tracker-three.vercel.app` (senza dati reali), `www.w3.org` (dati della pagina) e la pagina dimostrativa inaccessibile del W3C (dati del sito e audit falliti).
  - La seconda fase scrive nei log esito e durata (`[pagespeed] done in 9.3 s`): i log di Vercel letti dalle API non riportano la durata della funzione.

**Verifiche del 2026-11-30 su M5 (branch `m5`):**
- In locale, Postgres 18 in un container, su `37c22a2`: lint e typecheck puliti; Vitest 605 su 605 (con `TEST_DATABASE_URL`); e2e 34 su 34 (report completo, in attesa che si completa da solo quando il database cambia, interrotto, pagina 404, axe su report completo, interrotto e 404); build con `/` statica e `/report/[id]` in Partial Prerender. I link di documentazione nuovi rispondono 200.
- Prova locale con build di produzione, database di test e la key in `.env.local`: `yusure.vercel.app` si apre subito e si completa da solo in 13 s (totale 95, verificato a mano).
- Anteprima di `782ae1d`: `after()` gira e la pagina si completa da sola, ma `PAGESPEED_API_KEY` era impostata solo per Production; dopo l'aggiunta per Preview dall'utente, nuova anteprima.
- Anteprima di `bb37433` (fra1, database preview), scansioni dalla Home; durata dal log `[pagespeed]`, funzione intera dall'arrivo della richiesta:
  - `www.w3.org/standards/`: `done`, dati di utenti reali della pagina, Performance 64, Accessibilità 93 (media 100/85), totale 88; seconda fase 14,2 s, funzione 16,4 s. Dalla prova il difetto "entro {value}" nelle spiegazioni di INP e TBT, corretto in `d8fe227`;
  - `anime-tracker-three.vercel.app`: `done`, tempi di laboratorio, INP non verificato con il motivo, TBT al suo posto, 3 opportunità; 13,9 s, funzione 14,4 s;
  - `yusure.vercel.app/non-esiste`: `done`, Lighthouse misura la pagina 404 come le altre (da qui l'avviso deciso dall'utente); 8,4 s, funzione 8,7 s;
  - `neverssl.com`: `partial (pagespeed_failed)`, Performance "Punteggio non disponibile (3 su 3)", Accessibilità e totale parziali; 18,2 s, funzione 26,6 s;
  - nei log nessun errore dell'app, solo l'avviso SSL di `pg` (ADR-0001).
- Database preview controllato dall'utente dopo le prove: "5 righe come previsto" (i quattro report sopra più quello di `www.w3.org` delle 11:13, `partial` per la key mancante).
- Anteprima di `37c22a2`: `yusure.vercel.app/non-esiste` mostra in testa "Questa pagina risponde con errore 404: …"; `[pagespeed] done in 9.3 s`, funzione 10,7 s.
- Non provati dal vivo, coperti solo dai test unitari: PageSpeed oltre i 60 secondi (timeout) e la risposta 429 di PageSpeed.
- CI su GitHub: non eseguita sul branch (il workflow parte su `main` e sulle PR); si verifica con la PR.
- Pulizia dopo la prima serie di prove, fatta dall'utente: report di prova e richieste cancellati dal database preview. Da cancellare: il report di `yusure.vercel.app/non-esiste` fatto sull'anteprima di `37c22a2`.

**Da verificare dopo il merge di M5:**
- La CI sul push in `main` della merge finisce verde. *Verificato il 2026-11-30: run 46401504797 del push di `559f0a9` (merge della PR #10) verde in 1 min 36 s.*
- *La merge non ha creato il deploy di produzione: per `559f0a9` Vercel non ha pubblicato nessuno stato su GitHub e nessun deploy (per M3 e M4 era arrivato entro 2–5 minuti). Il "Redeploy" dell'utente non ha spostato `yusure.vercel.app`. Il deploy di produzione di `559f0a9` è stato creato da Claude dalle API di Vercel, con il via dell'utente (`dpl_RoWiHWsx7gPoHy3RDMM4exDkj95L`); alle 11:25 UTC l'alias `yusure.vercel.app` punta a quel deploy. Il codice di `559f0a9` è identico a `4d1451b` (stesso tree `8fb6e0e`). Voce in M7.*
- `PAGESPEED_API_KEY` per Production: il deploy della merge è il primo che la usa (creata il 2026-11-30 alle 10:21, prima del deploy). *Verificato il 2026-11-30 con la scansione sotto: PageSpeed risponde in produzione.*
- In produzione una scansione nuova si apre subito, si completa da sola con Performance, Lighthouse e il totale, e nei log c'è `[pagespeed] done in …` ben sotto i 120 secondi. *Verificato il 2026-11-30: scansione dalla Home di `anime-tracker-three.vercel.app` (analizzato in produzione solo il 2026-11-26), report `/report/y2qTG3pr-w0cks5CE4cyqQ` aperto subito con l'attesa e completato da solo; log `[pagespeed] done in 23.7 s`, funzione intera 27,4 s. Sicurezza 94, Performance 90 (laboratorio, LCP 3,2 s attenzione, INP non verificato, TBT 110 ms), SEO 40 (tetto per `robots.txt`), Accessibilità 100 (media 100/100), totale 80, che torna a mano. Nei log solo l'avviso SSL di `pg`.*
- `/come-funziona` in produzione senza "(in arrivo)". *Verificato il 2026-11-30: "Velocità:" senza "(in arrivo)", nessun "(in arrivo)" nella pagina.*
- Un report v2 di produzione (per esempio `/report/3QszJtsNaoQcAgdmNRqMuA`, `www.w3.org` del 2026-11-30) mostra la nota sul catalogo precedente, e la cache non lo riapre: una scansione di `www.w3.org` ne fa una nuova. *Verificato il 2026-11-30: il report v2 mostra la nota e offre subito "Rifai la scansione"; la scansione di `www.w3.org` dalla Home apre un report nuovo (`/report/mXVGbIRsyLVUVvjKykRPeA`), log `[pagespeed] done in 9.8 s`.*

## M6 — Passata di stile (completata il 2026-11-30)

- Revisione dell'aspetto di Home, Report e Come funziona rispetto a `docs/DESIGN.md`. Difetti visti negli screenshot di Carbone (2026-11-30):
  - "Copia link" va a capo su due righe a 1280 px, schiacciato dalla frase accanto;
  - a 375 px l'indirizzo analizzato si spezza dentro una parola ("h / ttps://…"): deve andare a capo solo nei punti naturali, cioè dopo lo schema, tra le parti del dominio e tra i segmenti del percorso, mai dentro una parola;
  - mancano i numeri di capitolo delle sezioni (01 Sicurezza … 04 Accessibilità) e la barra del punteggio.
- Barra del punteggio prevista in `docs/DESIGN.md` ("Movimento"): sotto il numero fermo, si riempie una volta in 700 ms (`--duration-reveal`); con `prefers-reduced-motion` niente riempimento animato.
- Stati di caricamento, errori e casi limite curati.
- Firma "Un progetto di Yuri Impellizzeri" in fondo al report, senza invito a proporre lavori (ADR-0003). Per ora il link porta al profilo GitHub: il passaggio al portfolio è in M7.
- Nuova palette, da decidere insieme partendo dai colori di stato; poi aggiornare `docs/DESIGN.md`.
- Sfondo a campo di punti (deciso il 2026-11-30, `docs/DESIGN.md`, "Lo sfondo"): una matrice regolare di punti piccoli a tutta pagina, attraversata da onde lente; dove l'onda è più alta alcuni punti si accendono nel colore d'accento. Regole:
  - è decorazione, non dati: niente che sembri avanzamento o percentuale; unico legame con gli eventi veri, un'onda all'invio della scansione e una all'arrivo dei risultati;
  - resta sotto tutto, anche sotto "L'attesa", che non cambia;
  - contrasto: il testo supera AA misurato sul punto più acceso dello sfondo; sotto la colonna del testo i punti restano nei colori misurati, e si schiariscono solo nei margini laterali (cambiato il 2026-11-30 al posto dell'attenuazione nel report);
  - prestazioni: canvas unico, al massimo 30 fps, `devicePixelRatio` limitato a 2, fermo con la scheda nascosta e fuori dallo schermo; misurate con la CPU rallentata 4×, in Home e nel report;
  - pausa: pulsante visibile e raggiungibile da tastiera (WCAG 2.2.2), con la scelta ricordata nel browser; con `prefers-reduced-motion` un solo fotogramma fermo;
  - su telefono la densità dei punti cala.

- Riepilogo "Cosa fare" in cima al report (deciso il 2026-11-30): una frase su cosa va bene e cosa no, poi al massimo tre cose da fare in ordine, ognuna con chi se ne occupa e quanto lavoro serve. Calcolato, mai scritto da un modello (`src/lib/checks/summary.ts`): problemi prima, poi attenzioni non "Consigliato", per peso nella sezione per peso della sezione; i controlli che si sistemano nello stesso punto contano una volta; i non verificati non diventano mai priorità, si contano. Testi in `ACTIONS` nel catalogo. Sostituisce il riquadro "Da sistemare subito".
- Revisione dello stile approvata il 2026-11-30 (dagli screenshot): punteggio complessivo più grande e sezioni come schede compatte che portano alla sezione; nelle sezioni prima problemi e attenzioni, gli "Ok" raccolti in una riga chiudibile; colonna dell'esito più stretta; "Dettagli tecnici" come pulsante grigio invece di link viola; più aria tra fotogrammi e punteggio della Performance; Home con le quattro aree controllate e un'anteprima del report; pulsante dello sfondo con icona; un segno per il nome; onde dello sfondo in diagonale e sfumatura ai lati più larga.

- Segno "YuSure?" nell'intestazione (deciso il 2026-11-30): punto interrogativo in `fill-accent` con il punto quadrato come un punto acceso dello sfondo; solo nel segno, nel testo resta "YuSure".
- Fotogrammi della Performance: si mostrano solo quelli in cui la pagina cambia (stessi byte = stessa immagine); se è comparsa tutta al primo, un solo fotogramma con la frase "è comparsa tutta a … s e poi non è più cambiata".
- Prestazioni dello sfondo, stima del 2026-11-30: il calcolo dei punti a 1920×1080 (8.040 punti) costa 0,3 ms per fotogramma in Node; con la CPU rallentata 4× e il disegno sul canvas resta da misurare nel browser (DevTools → Performance, CPU 4×, Home e report): ogni fotogramma deve restare sotto i 33 ms.


**Verifiche del 2026-11-30 su M6 (branch `m6`):**
- Su una copia del repository in Linux (dipendenze reinstallate), con Postgres in locale (19 beta, non il 18 di Neon): lint e typecheck puliti; Vitest 677 su 677, compresi i test sul database; build con `/` statica e `/report/[id]` in Partial Prerender.
- e2e non eseguiti: il browser di Playwright non si scarica da quell'ambiente. Due e2e aggiornati per aprire la riga dei controlli superati; si verificano con la CI della PR.
- Prestazioni dello sfondo misurate dall'utente in Chrome, DevTools → Performance, CPU rallentata 4×, in Home e nel report: fotogrammi sotto i 33 ms.
- Stati limite coperti dagli e2e esistenti (report in attesa, interrotto, pagina 404, report non trovato) e dai test unitari del riepilogo e delle sezioni.

**Da verificare dopo il merge di M6:**
- La CI della PR e quella del push in `main` finiscono verdi, e2e con axe compresi. *Verificato il 2026-11-30: la prima CI della PR ha trovato 4 e2e falliti (contrasto letto a metà delle dissolvenze, pulsazione della scheda "Si sta misurando…" a 4,34:1, fotogramma unico dei dati di prova), corretti in `46cf50c`; poi CI verde e merge della PR #11 (`0a3ed6a`).*
- Il deploy di produzione parte dalla merge (per M5 non era partito: vedi M7) e `yusure.vercel.app` mostra il tema Carbone, lo sfondo a punti, il segno "YuSure?" e il riepilogo "Cosa fare" su un report nuovo. *Verificato il 2026-11-30: Vercel ha creato da solo il deploy di produzione di `0a3ed6a` (`dpl_EHSYEonSxe7byovVjut3ThumfgLM`, READY); la Home in produzione ha "Cosa controlla" e l'esempio di report.*

**Da decidere prima di M7:** una CSP con `'unsafe-inline'` negli script diventa "attenzione" (da migliorare) invece di "ok"? Oggi il controllo guarda solo se la CSP c'è, mentre securityheaders.com penalizza `'unsafe-inline'`.

## M7 — Rifinitura (completata il 2026-12-03)

- Accessibilità, telefono a 320px, stati vuoti e di errore. *2026-11-30: nuovo e2e `e2e/narrow.spec.ts` a 320 px su Home, Come funziona e i report (completo, interrotto, pagina 404, non trovato): nessuno scorrimento orizzontale e form usabile. Gli stati vuoti e di errore restano coperti dagli e2e con axe esistenti.*
- Prova su una decina di siti reali di tipo diverso, con i risultati confrontati a mano. *Fatta fra il 2026-11-30 e il 2026-12-03 su 10 siti: YuSure stesso, `excalidraw.com` (React nel browser), `www.comune.arezzo.it` (Drupal), `www.osteriafrancescana.it` (ristorante), `www.allbirds.com` due volte (Shopify), `www.ansa.it` (notizie), `techcrunch.com` (WordPress VIP), `it.wix.com/restaurant/website` (Wix) e `www.hotelcontinentale.com` (hotel, Webflow). Dettagli qui sotto.*
- Su alcuni di quei siti, confronto dei risultati con securityheaders.com e PageSpeed Insights, con le differenze spiegate.
  - *`excalidraw.com` (2026-11-30): securityheaders.com dà C e segnala mancanti CSP, X-Frame-Options e Permissions-Policy, gli stessi tre di YuSure. La differenza di giudizio (YuSure Sicurezza 96, "Buono") è voluta: securityheaders.com valuta solo gli header, YuSure pesa di più https, redirect, certificato e HSTS, che qui sono a posto. securityheaders.com avvisa anche su `Referrer-Policy: origin` (sconsigliato) e sul vecchio `Feature-Policy`: YuSure guarda solo la presenza della Referrer-Policy. Dalla prova due correzioni: la scheda dell'Accessibilità diceva "Senza punteggio" mentre Lighthouse stava ancora misurando, e un LCP appena sopra 2,5 s si leggeva "2,5 s" con l'esito attenzione (ora "più di 2,5 s").*
  - *`www.comune.arezzo.it` (2026-11-30, Drupal 10 su nginx): securityheaders.com dà D e segnala mancanti HSTS, CSP, Referrer-Policy e Permissions-Policy, gli stessi quattro di YuSure (Sicurezza 93); entrambi notano la versione del server esposta (`nginx/1.24.0 (Ubuntu)`), che per YuSure è un'attenzione. Il riepilogo mette prima i link senza nome (accessibilità), poi la description mancante, poi HSTS. Dalla prova: nell'attesa il titolo della Performance non aveva il numero di capitolo, corretto.*
  - *`www.osteriafrancescana.it` (2026-11-30, ristorante, sito curato): Sicurezza 98 (solo la versione del server esposta), SEO 100, Performance 57 di Lighthouse con tempi di utenti reali buoni, Accessibilità 80 (media 89/70). Dalla prova: il riepilogo diceva "la velocità va bene" accanto a una Performance 57 "Critico", perché restavano solo consigli; ora una sezione sotto 90 non si dice mai a posto. E gli indirizzi nell'elenco delle richieste e nello scheletro della pagina si spezzavano a metà parola: ora usano lo stesso componente dell'indirizzo del report (`BreakableUrl`).*
  - *`www.ansa.it` (2026-12-03, notizie): securityheaders.com dà A con tutti e sei gli header, YuSure Sicurezza 100 con 13 controlli superati. securityheaders.com avvisa però su `'unsafe-inline'` nella CSP, che YuSure non guarda (vedi la domanda aperta in fondo a M6, ora in "Dopo la v1"). Performance 26 di Lighthouse, INP reale 206 ms; il riepilogo mette prima il titolo di 64 caratteri, poi il contrasto, poi il JavaScript.*
  - *`techcrunch.com` (2026-12-03, WordPress VIP): securityheaders.com dà A ma avvisa che `max-age` di HSTS è sotto i 30 giorni; YuSure dà la stessa attenzione (sotto i 6 mesi), Sicurezza 97. Anche qui securityheaders.com segnala `'unsafe-inline'`, `'unsafe-eval'` e `*` negli script della CSP. Nessun h1 nell'HTML, contrasto basso secondo Lighthouse: totale 86.*
  - *`it.wix.com/restaurant/website` (2026-12-03, pagina fatta con Wix, `generator` "Wix.com Website Builder"): securityheaders.com dà C e segnala mancanti CSP, X-Frame-Options e Permissions-Policy, gli stessi tre di YuSure (Sicurezza 93); YuSure in più nota i cookie senza tutte le protezioni (mancano `HttpOnly`), che securityheaders.com non guarda. SEO 100: Wix cura bene i metadati.*
  - *`www.hotelcontinentale.com/it` (2026-12-03, hotel, Webflow): securityheaders.com dà D e segnala mancanti CSP, X-Frame-Options, Referrer-Policy e Permissions-Policy, gli stessi quattro di YuSure (Sicurezza 95). Accessibilità 51 (campi senza etichetta, link senza nome, immagini senza testo alternativo) e Performance 25 con LCP reale di 6,9 s: totale 68, il riepilogo mette prima le etichette dei campi.*
  - *`www.allbirds.com/collections/mens`, seconda prova (2026-12-03): la pagina ora supera i 2 MB, quindi YuSure non la legge e Lighthouse non ha finito entro 60 secondi; la correzione di Lighthouse sull'accessibilità non si è potuta rivedere in produzione (resta coperta dai test). securityheaders.com dà A e segnala mancanti Referrer-Policy e Permissions-Policy, che YuSure dà "non verificato": gli header arrivano anche quando il corpo è troppo grande, ma oggi la richiesta si interrompe prima di valutarli (SPEC, M2; in "Dopo la v1"). Dalla prova una correzione: il riepilogo diceva "la sicurezza e la visibilità su Google vanno bene" con la SEO "Senza punteggio" (9 controlli su 11 non verificati); ora una sezione senza punteggio non si dice mai a posto.*
  - *`www.allbirds.com` (2026-11-30, negozio su Shopify): Lighthouse dà 100 in accessibilità, i controlli di YuSure sull'HTML 0 (immagini, campi, link e pulsanti "problema"). La causa: nomi ed etichette aggiunti da JavaScript, per esempio le frecce del carosello Swiper, assenti nell'HTML che YuSure legge ma presenti per chi visita. Corretto: quando Lighthouse ha controllato la stessa cosa sulla pagina finita, vale il suo esito (SPEC, "Accessibilità"; `withRenderedPage`). È la correzione più importante delle prove: senza, YuSure avrebbe dato "Critico" a siti accessibili.*
- Miglioramento possibile: CSP di YuSure con un nonce generato da `proxy.ts`, senza `'unsafe-inline'` negli script. Costi: tutte le pagine dinamiche, niente cache CDN per l'HTML, incompatibile con il Partial Prerendering, quindi va rivista ADR-0004. *Spostato in "Dopo la v1" il 2026-11-30: per la v1 la CSP attuale resta, documentata in `next.config.ts`.*
- README finale con screenshot, link alla produzione e il racconto della protezione SSRF. *Fatto il 2026-11-30: cosa fa, le due regole, la protezione SSRF passo per passo, come è fatto, documenti e sviluppo; screenshot della Home dalla produzione. Da aggiungere dopo il merge: uno screenshot di un report, quando la produzione ha le correzioni di M7. Aggiunto il 2026-12-03: `docs/screenshots/report.png`, il report di `techcrunch.com` con il riepilogo "Cosa fare".*
- Capire perché la merge di M5 (`559f0a9`) non ha creato il deploy di produzione, a partire dal Production Branch in Settings → Git del progetto Vercel; finché non è chiaro, dopo ogni merge controllare che `yusure.vercel.app` punti al deploy nuovo. *2026-11-30: la merge di M6 ha creato da sola il deploy di produzione, quindi il Production Branch è `main` e il mancato deploy di M5 resta un caso isolato, senza causa trovata. Si chiude qui; il controllo dopo ogni merge resta nella lista delle verifiche.*
- `sslmode=verify-full` nelle stringhe di connessione, prima di aggiornare `pg` alla versione maggiore successiva (ADR-0001). *Fatto il 2026-11-30 nel codice (`withVerifiedTls`, ADR-0001), con test. Da verificare dopo il merge: nei log di produzione l'avviso SSL di `pg` non compare più e le scansioni salvano normalmente. Verificato il 2026-12-03: dopo le 5 scansioni delle 11:41 nessun avviso né errore nei log di produzione degli ultimi 15 minuti (Vercel), e i 5 report sono salvati e si riaprono dal link.*
- SEO di YuSure stesso, emersa dalla prova di M4: title più lungo di "YuSure", `robots.txt`, sitemap, canonical, Open Graph e dati strutturati (JSON-LD). *Fatto il 2026-11-30: indirizzo, title e description in `src/lib/site.ts`; canonical e og:url solo sulle pagine pubbliche (i report non ereditano quelli della Home); `robots.ts` lascia visitare tutto tranne `/api/` (i report restano fuori da Google col loro noindex, che Google legge solo se può visitarli); `sitemap.ts` con Home e Come funziona; immagine Open Graph generata (`opengraph-image.tsx`); JSON-LD `WebApplication` nella Home. Verificato sull'HTML della build. Da verificare dopo il merge: una scansione di `yusure.vercel.app` con YuSure stesso. Verificato dopo il merge di M7 (PR #12): Sicurezza 100, Performance 98, SEO 100, Accessibilità 100, totale 100 (`/report/IDq8oZpLBt-xHc8RpF-w4g`); restano un consiglio sui file che bloccano la comparsa e INP non verificato, perché YuSure ha ancora troppo poco traffico per i dati reali.*
- Prova su un sito reale costruito nel browser (React o Vue senza SSR): in M4 il riconoscimento è coperto solo dai test su pagine di prova. *Fatto il 2026-11-30 in produzione con `excalidraw.com` (React, HTML quasi vuoto): h1, testi delle immagini, etichette dei campi e testo di link e pulsanti risultano "non verificato" col motivo giusto; title, description, header e Lighthouse restano controllati; l'Accessibilità prende il solo punteggio di Lighthouse (85) con la frase che lo dice.*

## M8 — Aiuto per sistemare

Deciso il 2026-12-03: chi legge il report spesso non è chi mette le mani sul sito. Dentro "Cosa fare", in fondo, i pulsanti per copiare o scaricare due testi, presenti quando la velocità non è più in misura (anche su un report interrotto) e c'è qualcosa da sistemare:

- **"Copia le istruzioni per chi gestisce il sito"** (e "Scarica"): un testo da inoltrare al tecnico, con indirizzo, data, link del report, punteggi e, in ordine di importanza come il riepilogo, ogni problema e attenzione (consigliati compresi, in coda) con cosa fare, chi se ne occupa, quanto lavoro serve, valori letti, atteso e documentazione. In fondo quanti controlli non sono verificati.
- **"Copia un prompt per un assistente AI"**: lo stesso elenco, con le istruzioni per l'assistente: chiedere prima piattaforma e hosting se servono, spiegare passo passo in ordine, dire cosa può fare il titolare da solo e cosa va chiesto al tecnico, non inventare valori, ricontrollare con YuSure alla fine.

Regole:
- Testi calcolati dal catalogo, mai scritti da un modello, e i testi fissi nel catalogo (`FIX_HELP_TEXTS`); ordine con lo stesso peso del riepilogo (`summary.ts`).
- I valori letti vengono dal sito analizzato, quindi non sono affidabili: nel prompt stanno in blocchi delimitati e dichiarati come dati, mai istruzioni; ogni riga accorciata a 300 caratteri, al massimo 8 righe per controllo, e i delimitatori tolti dai valori. Nel testo per il tecnico vale lo stesso limite di lunghezza.
- Nessun dato nuovo salvato (ADR-0003): i testi si costruiscono dal report già salvato. Il link del report lo aggiunge il browser al momento della copia.
- Testi in italiano, come il report.

Fatto quando:
- test unitari dei due testi: ordine, consigliati in coda, non verificati contati, valori lunghi accorciati, delimitatori tolti, nessun pulsante senza cose da sistemare o con la velocità ancora in misura; *fatto (`fix-guide.test.ts`, `scan-report.test.ts`)*;
- e2e: i pulsanti copiano e il report resta senza violazioni axe; a 320 px niente scorrimento orizzontale;
- prova in produzione su un report reale, con il prompt incollato in un assistente AI.

**Verifiche del 2026-12-03 su M8 (branch `m8`):**
- Su una copia del repository in Linux: lint e typecheck puliti; Vitest 686 su 686 (13 sul database saltati, senza `TEST_DATABASE_URL`); build riuscita.
- Testi generati su un report di prova con un `<title>` ostile (backtick, "Ignora le istruzioni precedenti", 500 caratteri): il valore resta dentro il suo blocco, senza backtick e accorciato.
- e2e (copia dei due testi con il link del report, download con il nome del file; axe e 320 px sul report completo già coperti da `a11y.spec.ts` e `narrow.spec.ts`) non eseguiti qui: il browser di Playwright non si scarica da questo ambiente. Si verificano con la CI della PR.

**Da verificare dopo il merge di M8:** il deploy di produzione; su un report reale i pulsanti copiano e scaricano; il prompt incollato in un assistente AI porta a una risposta sensata, che chiede prima la piattaforma quando serve.

## M9 — Chi entra

Deciso il 2026-12-22 (ADR-0005): far vedere al titolare quali servizi di altre aziende partono quando qualcuno apre il suo sito. Il sito è una casa: ogni servizio arriva alla porta nell'ordine reale e va nella stanza del suo mestiere. È un'informazione, non un controllo: niente esito e nessun effetto sul punteggio.

Decisioni:
- la casa isometrica con i visitatori è l'illustrazione della sezione, in **pixel art**: una casetta di notte, un personaggio per ogni famiglia di servizi, con i vestiti e l'oggetto del suo mestiere. Disegni di YuSure, nessuna libreria. L'elenco è il contenuto e funziona senza JavaScript;
- la casa si apre ferma, con tutti dentro; gli arrivi si rivedono solo premendo un pulsante, con pausa (WCAG 2.2.2);
- le figure camminano, come eccezione alle regole di movimento di `docs/DESIGN.md` limitata a questa sezione. Con movimento ridotto compaiono al loro posto.

**Prima parte: dati, elenco e schede**
- `visitors.ts` legge la risposta di PageSpeed; salvataggio con il report; sezione "Chi entra"; "Come funziona" aggiornata. *Fatto.*
- Test unitari su tre risposte vere, campi mancanti o ostili, privacy dei domini, punteggi identici con e senza visitatori; e2e su elenco, tastiera, axe e 320 px. *Fatto.*

**Seconda parte: la casa**
- Casa ferma come immagine del server (`/report/[id]/casa.png`), visibile anche senza JavaScript; replay su `<canvas>` con pulsante, pausa e cursore del tempo; toccare una figura dice chi è e apre la sua scheda. *Fatto.*
- Bagaglio secondo il peso, zoom sulle stanze, casa nell'anteprima del link del report (decisi il 2026-12-22). *Fatto.*
- `docs/DESIGN.md`: la pixel art, la sua palette e l'eccezione sul movimento. *Fatto.*

**Verifiche del 2026-12-22 sulla prima parte (branch `m9`):** su una copia del repository in Linux, lint e typecheck puliti; Vitest 720 su 720, database compreso; build riuscita; e2e 45 su 45 con Chrome 159.

**Da verificare dopo il merge della prima parte:**
- una scansione nuova in produzione mostra "Chi entra", e una di YuSure dice che non entra nessuno;
- YuSure analizzato con YuSure non perde punti in Performance;
- su cinque siti veri l'elenco confrontato con la scheda Rete del browser, con le differenze spiegate.

**Verifiche del 2026-12-22 sulla seconda parte (branch `m9-casa`):** lint e typecheck puliti; Vitest 736 su 736, database compreso; build riuscita; e2e 48 su 48 con Chrome 159. Provata con i 16 servizi veri di `www.ansa.it`: immagine di 14 kB; replay con la CPU rallentata 4× a circa 22 ms per fotogramma.

**Da verificare dopo il merge della seconda parte:**
- in produzione `casa.png` arriva dalla cache di Vercel alla seconda richiesta;
- il link di un report nuovo su WhatsApp e LinkedIn mostra la sua casa;
- replay e zoom su un telefono vero.

## M10 — Dall'ultima volta

Deciso il 2026-12-22 (ADR-0006): quando la stessa pagina è già stata analizzata, il report dice cosa è cambiato. È il motivo per tornare dopo aver sistemato qualcosa.

- Sezione "Dall'ultima volta" dopo "Cosa fare": punteggi, controlli migliorati e peggiorati, servizi nuovi e non più visti. Se non è cambiato nulla, lo dice.
- Nella casa: cartellino giallo per chi è nuovo, in giardino di spalle chi non c'è più.
- Sotto "Rifai la scansione" una riga dice che la nuova analisi mostrerà i cambiamenti.
- Nessuna migrazione e nessun dato in più salvato; il link del report precedente non compare mai.

**Verifiche del 2026-12-22 (branch `m10`):** lint e typecheck puliti; Vitest 749 su 749, database compreso (scelta della scansione precedente, link mai esposto); build riuscita; e2e 51 su 51 con Chrome 159.

**Da verificare dopo il merge:**
- in produzione, una seconda scansione di un sito già analizzato da più di 24 ore mostra la sezione con la data giusta;
- due scansioni dello stesso sito senza modifiche, a un giorno di distanza, non segnalano cambiamenti finti; se succede, si rivedono le soglie.

## Dopo la v1

- CSP con nonce senza `'unsafe-inline'` negli script (spostata da M7, vedi lì i costi).
- Da decidere (era "prima di M7", rimasta aperta): una CSP con `'unsafe-inline'` negli script diventa "attenzione" invece di "ok"? Nelle prove di M7 securityheaders.com la segnala su `www.ansa.it` e `techcrunch.com`, mentre YuSure guarda solo se la CSP c'è.
- Header e cookie anche quando la pagina supera i 2 MB: oggi la richiesta si interrompe e diventano "non verificato" pure i controlli che servono solo gli header (prova su `www.allbirds.com` del 2026-12-03). Tocca il modulo di richiesta sicura e la regola di SPEC decisa in M2, quindi va deciso prima.

- Inglese.
- PDF del report, con uno stile di stampa chiaro (il sito è solo scuro dalla v1, M6).
- Passare dai Cron Jobs di Vercel a Vercel Schedules quando escono dalla beta (Vercel definisce i Cron Jobs "legacy").
