# YuSure?

**Il tuo sito è in buona salute?** Inserisci un indirizzo e ricevi un report in italiano semplice su sicurezza, velocità, visibilità su Google e accessibilità, con un punteggio, le tre cose da fare per prime, i servizi di altre aziende che la pagina chiama e un link da condividere.

**In produzione:** [yusure.vercel.app](https://yusure.vercel.app)

![La Home di YuSure](docs/screenshots/home.png)

![Un report: punteggio, il riepilogo "Cosa fare" e le prime tre cose da sistemare](docs/screenshots/report.png)

![La sezione "Chi entra": una casa in pixel art di notte, con un personaggio numerato per ogni servizio che la pagina chiama](docs/screenshots/chi-entra.png)

## Cosa fa

- **Sicurezza:** https, passaggio da http a https, certificato e scadenza, HSTS, contenuti misti, header di sicurezza, cookie, versioni del software esposte.
- **Velocità:** PageSpeed Insights di Google, con i tempi degli utenti reali quando ci sono (LCP, CLS, INP) e quelli di un telefono simulato quando non ci sono, più i fotogrammi del caricamento.
- **Visibilità su Google:** noindex, titolo, descrizione, robots.txt, sitemap, lingua, titoli, canonical, anteprime per i social, dati strutturati.
- **Accessibilità:** testi delle immagini, etichette dei campi, nomi di link e pulsanti, contrasto; i controlli sull'HTML sono corretti da Lighthouse quando lui ha visto la pagina finita.
- **Cosa fare:** in cima al report, al massimo tre azioni in ordine di importanza, con chi se ne occupa e quanto lavoro serve. È calcolato dai pesi dei controlli, non scritto da un modello. Da lì si copiano le istruzioni per chi gestisce il sito o un prompt per un assistente AI.
- **Chi entra:** i servizi di altre aziende (statistiche, pubblicità, mappe, video) che partono quando qualcuno apre la pagina, prima di qualsiasi clic. Il sito è una casa in pixel art: ogni servizio arriva alla porta nell'ordine reale e va nella stanza del suo mestiere. Sotto c'è l'elenco, che funziona anche senza JavaScript. È un'informazione: non cambia il punteggio.
- **Dall'ultima volta:** se la pagina era già stata analizzata, cosa è migliorato, cosa è peggiorato e quali servizi sono nuovi o non si sono più visti.

<img src="docs/screenshots/confronto.png" alt="La sezione &quot;Dall'ultima volta&quot;: punteggio della performance da 40 a 64, un controllo migliorato, uno peggiorato, i servizi nuovi e quelli non più visti" width="600">

Le immagini della casa e del confronto usano dati di prova.

Due regole guidano tutto il progetto:
- **Solo controlli passivi.** YuSure legge quello che il sito mostra a qualsiasi visitatore: niente ricerca di file nascosti, niente invio di form, niente porte (ADR-0002).
- **Risultati onesti.** Se un controllo non si può fare (timeout, pagina costruita nel browser, API che non risponde), il report dice "non verificato" e perché: mai un "ok" o un "problema" dedotto da un errore.

## Lo scanner non deve diventare un'arma

Un server che scarica gli indirizzi scelti dagli utenti è il caso da manuale di **SSRF**: qualcuno potrebbe chiedergli `http://localhost`, la rete interna o il servizio di metadati del cloud (`169.254.169.254`), oppure un dominio che *risolve* verso uno di questi, oppure un sito che fa un redirect verso di loro.

Per questo ogni richiesta verso un indirizzo dell'utente passa da un solo modulo, [`src/lib/safe-request/`](src/lib/safe-request/), e mai da un `fetch` diretto (un test fallisce se qualcuno lo usa fuori da lì):

1. **Solo `http` e `https`, solo le porte 80 e 443**, niente credenziali nell'indirizzo, niente IP scritti a mano né nomi senza dominio (`localhost`, `intranet`).
2. **Il nome si risolve prima di connettersi**, e la richiesta si blocca se **anche uno** degli IP restituiti non è pubblico: privati, loopback, link-local, riservati, multicast, IPv4 dentro IPv6. Si controlla l'IP, non il nome: una lista di domini vietati si aggira con qualsiasi dominio che punta a un IP interno.
3. **La connessione va all'IP appena controllato**, senza risolvere il nome una seconda volta: così il *DNS rebinding* (il DNS che cambia risposta fra il controllo e la connessione) non funziona. Il TLS usa comunque il nome del dominio, per la verifica del certificato.
4. **I redirect si seguono a mano**, al massimo 5, e ogni passo ripete tutti i controlli.
5. **Limiti:** 10 secondi per richiesta, 2 MB di risposta (decompressione compresa), 30 secondi per tutta la scansione.

In più: 5 scansioni nuove all'ora per indirizzo IP e un tetto giornaliero, report riusati per 24 ore, e l'IP di chi scansiona salvato solo come hash con sale e cancellato entro 48 ore (ADR-0003). I dettagli, con le alternative scartate e le fonti, sono in [ADR-0002](docs/adr/0002-scansione-passiva-e-sicura.md).

## Come è fatto

Next.js (App Router) su Vercel, Postgres su Neon, TypeScript, Tailwind. La scansione avviene in due tempi: i controlli propri rispondono in pochi secondi e il report si apre subito, mentre PageSpeed lavora dopo la risposta (`after()`) e completa il report, che si aggiorna da solo (ADR-0003). La casa di "Chi entra" è disegnata da un piccolo motore di pixel art scritto per YuSure, senza librerie ([`src/lib/house/`](src/lib/house/)): lo stesso codice fa l'immagine sul server, l'anteprima del link e il replay nel browser.

| Documento | Cosa c'è |
|---|---|
| [docs/SPEC.md](docs/SPEC.md) | cosa controlla YuSure, con pesi, soglie e testi |
| [docs/MILESTONES.md](docs/MILESTONES.md) | il piano, M0–M10, con le verifiche di ogni milestone e le prove su siti reali |
| [docs/DESIGN.md](docs/DESIGN.md) | palette Carbone, tipografia, movimento, lo sfondo a punti, l'attesa, la pixel art |
| [docs/adr/](docs/adr/) | le decisioni: stack, scansione sicura, report e limiti, cache, "Chi entra", confronto |

## Sviluppo

```sh
npm install
cp .env.example .env.local   # poi compila i valori
npm run dev                  # http://localhost:3000
```

## Controlli automatici

A ogni pull request, a ogni push su `main` e a richiesta (`workflow_dispatch`), la GitHub Action [CI](.github/workflows/ci.yml) esegue lint, typecheck, test unitari ed e2e con axe, nel job `checks`.

### Protezione di `main`

Si imposta una volta sola su GitHub, dopo che `checks` ha completato almeno un run (altrimenti non compare fra i controlli selezionabili):

1. **Settings** → **Rules** → **Rulesets** → **New ruleset** → **New branch ruleset**.
2. **Ruleset name:** `main`. **Enforcement status:** Active. Nessuno nella **Bypass list**.
3. **Target branches** → **Add a target** → **Include default branch**.
4. In **Branch protections** seleziona:
   - **Restrict deletions** (già selezionata);
   - **Require a pull request before merging**, con **Required approvals** a 0: si entra solo con una PR;
   - **Require status checks to pass**: aggiungi `checks` con il pulsante **+** e, come sorgente, **GitHub Actions**; spunta **Require branches to be up to date before merging**;
   - **Block force pushes**.
5. **Create**.

Per controllare: un `git push` diretto su `main` viene rifiutato e una PR con `checks` rosso non si può unire.

## Database

Postgres su Neon, un branch per ambiente (ADR-0001). Le migrazioni sono file SQL in [`migrations/`](migrations/), applicati in ordine da [`scripts/migrate.mjs`](scripts/migrate.mjs): ognuno in una transazione, una volta sola, usando la connessione diretta `DATABASE_URL_UNPOOLED`.

```sh
npm run db:migrate   # legge .env.local; una variabile già esportata ha la precedenza
```

### Postgres per i test

I test sul database e gli e2e usano un Postgres 18 in un container, la stessa versione principale di Neon. Il database si svuota a ogni esecuzione, e per questo `TEST_DATABASE_URL` deve puntare a `localhost`.

```sh
docker run --rm -d --name yusure-test-db -p 127.0.0.1:5433:5432 \
  -e POSTGRES_PASSWORD=postgres -e POSTGRES_DB=yusure postgres:18   # oppure podman run
export TEST_DATABASE_URL=postgres://postgres:postgres@127.0.0.1:5433/yusure
npm test && npm run test:e2e
```

Senza `TEST_DATABASE_URL`:
- `npm test` salta i test sul database e lo segnala tra i test saltati;
- `npm run test:e2e` si ferma con un errore.

In CI il database è un service del job `checks`.
