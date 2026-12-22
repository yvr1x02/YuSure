# DESIGN — Direzione visiva

**Stato:** approvata (2026-11-25); tema scuro e palette Carbone dal 2026-11-30 (M6).

YuSure è uno strumento di misura: si apre un report, lo si legge, lo si mostra al titolare di un negozio o di un ristorante, si decide cosa sistemare. La pagina è scura e quieta, come lo schermo di uno strumento: il colore compare solo dove dice qualcosa, cioè negli esiti e nei link. La gerarchia la fanno le dimensioni del testo e lo spazio, i numeri si leggono da lontano, i dettagli tecnici restano a portata ma chiusi.

## Principi

1. **Leggibilità prima dell'estetica.** Un colore che non supera WCAG 2.2 AA non è disponibile.
2. **Se togliendolo non peggiora nulla, non c'è.** Ogni bordo, ombra o animazione deve giustificarsi.
3. **Gerarchia con spazio e dimensione**, non con riquadri e decorazioni.
4. **Niente aspetta il movimento.** Tutto è completo senza JavaScript e con `prefers-reduced-motion`.

## Superficie

Solo tema scuro nella v1 (deciso il 2026-11-30, M6): fondo carbone quasi nero e neutro come superficie principale, un grigio appena più chiaro come seconda superficie. Il colore sta solo negli esiti e nell'accento. Una versione chiara servirà per la stampa del PDF (dopo la v1).

## Colore

Palette **Carbone** (decisa il 2026-11-30, M6), nata dalla proposta "Inchiostri" portata su fondo scuro. È di YuSure. I componenti usano solo i token semantici, mai i valori grezzi. Niente valori arbitrari di Tailwind. Un test (`src/app/globals.test.ts`) legge `globals.css` e verifica i contrasti della tabella sotto: un token che scende sotto la soglia fa fallire i test.

### Valori grezzi

| Nome | Valore | Uso |
|---|---|---|
| `carbon-950` | `#111214` | superficie |
| `carbon-900` | `#1b1c1f` | seconda superficie |
| `carbon-850` | `#26272c` | punti dello sfondo |
| `carbon-800` | `#323439` | linee sottili, solo decorative |
| `carbon-600` | `#6e7178` | bordi dei campi |
| `carbon-400` | `#8f9297` | inchiostro tenue |
| `carbon-300` | `#a8aaae` | inchiostro attenuato |
| `carbon-100` | `#e8e8e6` | inchiostro, anello del focus |
| `violet-300` | `#b8adf7` | accento come testo (link) |
| `violet-400` / `violet-350` | `#9d8ff0` / `#b0a5f4` | fondo dei pulsanti, hover |
| `violet-950` | `#120f1f` | testo sui pulsanti |
| `violet-900` | `#2b2148` | punti accesi dello sfondo |
| `violet-600` | `#6f66a8` | cornice della casa, solo decorativa (M9) |

### Colori di stato

| Esito | Valore | Su superficie | Su seconda superficie |
|---|---|---|---|
| Ok | `#6cc59a` | 9,01:1 | 8,19:1 |
| Attenzione | `#e3a64f` | 8,78:1 | 7,98:1 |
| Problema | `#ff8f94` | 8,58:1 | 7,80:1 |
| Non verificato | `#8fb3d4` (blu acciaio) + bordo tratteggiato | 8,54:1 | 7,76:1 |

Tutti superano AA anche sulla seconda superficie. Il "non verificato" è blu acciaio e non grigio, così non si confonde con l'inchiostro attenuato. **L'esito non è mai affidato al solo colore:** sempre icona e parola (WCAG 1.4.1).

### Token semantici

| Token | Valore | Contrasto su superficie / seconda superficie |
|---|---|---|
| `surface` | `carbon-950` | — |
| `surface-raised` | `carbon-900` | — |
| `ink` | `carbon-100` | 15,28 / 13,89 |
| `ink-muted` | `carbon-300` | 8,06 / 7,32 |
| `ink-subtle` | `carbon-400` | 6,00 / 5,46 |
| `ink-accent` | `violet-300` (link, sottolineati) | 9,24 / 8,40 |
| `fill-accent` / `fill-accent-hover` | `violet-400` / `violet-350`, con testo `on-accent` | 6,84 / 8,56 (testo sul fondo) |
| `on-accent` | `violet-950` | — |
| `edge-subtle` | `carbon-800` (decorativo) | — |
| `edge` | `carbon-600` (bordi dei campi, almeno 3:1, WCAG 1.4.11) | 3,83 / 3,49 |
| `focus-ring` | `carbon-100` | 15,28 / 13,89 |
| `status-ok`, `status-warn`, `status-bad`, `status-unknown` | colori di stato | vedi sopra |
| `dot` / `dot-lit` | `carbon-850` / `violet-900` (sfondo a punti) | fondi: sul punto acceso `ink` 12,11, `ink-subtle` 4,76, stati da 6,77, `edge` 3,04 |

Il viola dell'accento non somiglia a nessuno stato: i link si riconoscono anche per la sottolineatura, gli esiti per icona ed etichetta.

## Tipografia

- **Hanken Grotesk** (SIL OFL 1.1): testo e interfaccia. 400 testo, 500 etichette e pulsanti, 600 titoli piccoli. Niente 700.
- **Bricolage Grotesque** (SIL OFL 1.1): solo display.
  - 800 maiuscolo: il nome YuSure e il **punteggio**.
  - 300: il **giudizio** ("Buono", "Da migliorare", "Critico") e le frasi grandi.
  - 200: i **numeri di capitolo** delle sezioni: 01 Sicurezza, 02 Performance, 03 SEO, 04 Accessibilità.
- **Monospace di sistema** (`ui-monospace`, nessun download): valori tecnici, header, millisecondi.
- Font in locale con `next/font/local`, file variabili `.woff2` (solo asse del peso, latino), licenze accanto ai file in `src/app/fonts/`. Nessuna dipendenza npm: Hanken Grotesk viene da `@fontsource-variable/hanken-grotesk` 5.3.0, Bricolage Grotesque dal portfolio; le licenze dai repository ufficiali dei due font.

### Perché Hanken Grotesk

Per il testo serve un grottesco neutro, aperto e leggibile a piccole dimensioni, con una licenza che permetta di tenerlo nel repository pubblico di YuSure. Hanken Grotesk (SIL OFL 1.1) ha tutte e tre le cose. Sono scartati i font la cui licenza vieta di distribuirli da un repository pubblico, come General Sans (ITF Free Font License v2.0 del 17 agosto 2026, §02). Bricolage Grotesque, più disegnato, resta al display: il nome, il punteggio e il giudizio.

### Scala

Testo con rapporto 1,125 (`xs`–`xl`), display con rapporto ~1,25. Tracking più stretto al crescere della dimensione.

## Impaginazione

- Una colonna di 48rem; testo al massimo 68 caratteri per riga.
- Spazio e dimensione separano le parti; linee sottili (`edge-subtle`) solo dove lo spazio non basta.
- Il riepilogo "Cosa fare" su `surface-raised`: è la prima cosa da leggere. Sotto, le quattro sezioni come schede con numero di capitolo, punteggio e barra.
- Header: il segno **YuSure?** (deciso il 2026-11-30, M6): il nome in Bricolage 800, seguito da un punto interrogativo disegnato in `fill-accent`, con il punto quadrato come un punto acceso dello sfondo. Si legge "You sure?", la domanda che fa lo strumento. Solo nel segno: nel testo e nei titoli delle pagine il nome resta "YuSure". Accanto, il pulsante dello sfondo e il link "Come funziona". Niente testata a folio.
- Raggi: 10px campi, 12px pulsanti, 16px pannelli.
- Funziona a 320px di larghezza senza scorrimento orizzontale.

## Un risultato del report

```
● Problema   Il sito non passa da http a https
             Chi scrive l'indirizzo senza "https" resta su una versione non protetta.
             ▸ Dettagli tecnici
```

- Esito: icona + parola nel colore di stato.
- Frase per il titolare in `ink`, spiegazione in `ink-muted`.
- "Dettagli tecnici" con `<details>`/`<summary>` nativi: valori letti in monospace, valore atteso, link a MDN o web.dev.
- "Non verificato" dice sempre il motivo.

## Movimento

Curve e durate di YuSure:

| Token | Valore | Uso |
|---|---|---|
| `--ease-state` | `cubic-bezier(0.4, 0, 0.2, 1)` | hover, focus, cambi di stato |
| `--ease-reveal` | `cubic-bezier(0.16, 1, 0.3, 1)` | comparse: fotogrammi, barra del punteggio |
| `--duration-hover` | 160ms | hover in entrata |
| `--duration-unhover` | 220ms | hover in uscita |
| `--duration-release` | 380ms | la luce del bordo che si spegne |
| `--duration-reveal` | 700ms | barra del punteggio |
| `--duration-reduced` | 200ms | tutto, con movimento ridotto |

- Pressione di un pulsante: `translateY(1px)` immediato, risalita in 190ms.
- Il punteggio è un numero fermo: **niente conteggio**. La barra sotto si riempie una volta, 700ms.
- Con `prefers-reduced-motion: reduce`: niente scrittura progressiva, niente pulsazioni, niente fotogrammi che scorrono, niente onde nello sfondo; tutto compare già fermo, al massimo con una dissolvenza di 200ms.

### Lo sfondo (deciso il 2026-11-30, M6)

Un campo di punti a tutta pagina: una matrice regolare di punti piccoli (`dot`), attraversata da onde lente. Dove l'onda è più alta, alcuni punti si accendono nel colore d'accento (`dot-lit`). Le onde sono bande che scorrono in diagonale, piegate da un'onda più lenta; le creste si accendono come linee sottili di punti da 2px, gli altri punti sono da 1,5px.

- **Decorazione, non dati.** Niente che sembri avanzamento o percentuale. Unico legame con gli eventi veri: un'onda parte dal pulsante all'invio della scansione e una dal centro dello schermo all'arrivo dei risultati di PageSpeed, su un report rimasto aperto durante l'attesa.
- **Sotto tutto**, anche sotto "L'attesa", che non cambia. I pannelli su `surface-raised` lo coprono.
- **Contrasto.** Ogni testo supera AA, e bordi e anello del focus 3:1, anche sul punto più acceso: il test dei contrasti misura `dot` e `dot-lit` come fondi. Per questo sotto la colonna del testo (48rem più 24px per lato) i punti usano sempre `dot` e `dot-lit`. Solo nei margini laterali degli schermi larghi, dove non c'è testo, si schiariscono in 220px fino a `dot-bright` (`carbon-100` all'11% al massimo) e `dot-lit-bright` (`violet-400` al 75% al massimo). Vale in tutte le pagine, senza attenuazioni.
- **Prestazioni.** Un solo `<canvas>`, al massimo 30 fotogrammi al secondo, `devicePixelRatio` al massimo 2; si ferma con la scheda nascosta e con il canvas fuori dallo schermo. Misurato con la CPU rallentata 4×, in Home e nel report.
- **Pausa.** Pulsante "Ferma lo sfondo" nell'intestazione, raggiungibile da tastiera (WCAG 2.2.2); la scelta resta nel browser.
- **Movimento ridotto.** Un solo fotogramma fermo, senza onde e senza pulsante.
- **Telefono.** Sotto i 640px di larghezza i punti sono più radi: uno ogni 24px invece di 16px. La colonna occupa tutto lo schermo, quindi i punti restano scuri.

### L'attesa (decisa il 2026-11-30, M6)

L'attesa è il momento in cui YuSure fa vedere che sta lavorando davvero. **Regola: solo cose vere.** Niente percentuali, barre di avanzamento o fasi inventate: quello che si mostra è ciò che YuSure fa o ha già letto, e il tempo che passa.

1. **Invio del form.** Sotto il pulsante compaiono, una riga alla volta come in un terminale, le richieste che YuSure fa sempre, con il dominio vero scritto dall'utente: la pagina in https, la stessa in http per vedere se porta a https, il certificato, `robots.txt`, la sitemap. Accanto, i secondi trascorsi. Le righe non dicono "fatto": dicono cosa si sta chiedendo.
2. **Attesa di PageSpeed.** I risultati delle altre sezioni sono già leggibili. Nell'area Performance, non a tutto schermo per non coprire i risultati:
   - lo **scheletro della pagina analizzata**, costruito con i dati della prima fase (`outline`, ADR-0003): la barra dell'indirizzo con l'indirizzo vero, il title, i titoli `h1`–`h3` con il loro testo, blocchi per immagini e link nel numero contato, gli header letti; se la pagina si costruisce nel browser, lo scheletro è vuoto e lo dice;
   - le **frasi su cosa fa Google**, vere per ogni misura: un telefono Android di fascia media simulato, una rete mobile lenta simulata (circa 1,6 Mbit/s e 150 ms di latenza) e il processore rallentato di 4 volte (fonti: la pagina "About" di PageSpeed Insights e `docs/throttling.md` di Lighthouse);
   - il **tempo trascorso** dalla scansione, in secondi.
3. **Arrivo.** Quando PageSpeed risponde, i **fotogrammi del caricamento** che Lighthouse restituisce (`screenshot-thumbnails`, uno ogni mezzo secondo circa) compaiono uno dopo l'altro con il loro tempo, poi la **barra del punteggio** si riempie.

Vincoli:
- **Pausa.** Tutto ciò che si muove o si aggiorna da solo per più di 5 secondi (righe che si scrivono, scheletro che pulsa, secondi che scorrono) ha un pulsante "Metti in pausa" (WCAG 2.2.2).
- **Movimento ridotto.** Con `prefers-reduced-motion` le righe e i fotogrammi compaiono già tutti, lo scheletro è fermo e i secondi si aggiornano senza animazione.
- **Contrasto.** Lo scheletro usa solo i token di Carbone, con testo che rispetta le soglie della tabella dei contrasti.
- **Prestazioni.** Le animazioni usano solo `opacity` e `transform`; si misurano con la CPU rallentata 4× negli strumenti del browser, senza perdere fotogrammi evidenti.

### La casa (decisa il 2026-12-22, M9)

L'illustrazione di "Chi entra": il sito è una casetta di notte, i servizi di altre aziende sono gli ospiti. È l'unico disegno in **pixel art** di YuSure.

- **Racconta solo dati veri.** Chi c'è, in che ordine è arrivato, di quale famiglia è (vestiti, oggetto e stanza) e quanto ha scaricato (niente bagaglio, valigia da 50 kB, baule da 300 kB, carrello da 1 MB). Niente che somigli a un voto: la casa è uguale per tutti i siti, senza pioggia o crepe per chi va male.
- **Palette propria,** fuori da Carbone, solo dentro il disegno. Nessun colore del disegno indica un esito. La cornice a gradini usa `violet-600`.
- **L'elenco è il contenuto.** La casa ha una descrizione breve; tutto quello che mostra si legge anche nell'elenco e nelle schede. Il tocco sul disegno è una scorciatoia: per le stanze ci sono i pulsanti, per gli ospiti le righe dell'elenco.
- **Dall'ultima volta (M10).** Chi è nuovo ha il cartellino giallo e "Nuovo" nell'elenco. Chi non c'è più sta in giardino, di spalle, senza numero (al massimo cinque); i nomi sono nella sezione "Dall'ultima volta".
- **Dimensioni.** 368 × 250 pixel, mostrati a 2× esatti nella colonna del report. Sul telefono i numeri sono piccoli: per questo ogni stanza si ingrandisce al doppio.
- **Eccezione sul movimento.** Qui, e solo qui, le figure camminano. Il replay parte solo con il pulsante e si mette in pausa (WCAG 2.2.2). Con movimento ridotto gli ospiti compaiono al loro posto e lo zoom dura al massimo 200ms, come il resto.
- **Prestazioni.** La casa ferma è un PNG di circa 14 kB fatto dal server, caricato quando sta per entrare nello schermo. Il codice che disegna arriva solo quando qualcuno chiede il replay o sceglie un ospite.
- **Un solo disegno.** `src/lib/house/` lo usano il server, il browser e l'anteprima del link. Se cambia, si alza `HOUSE_VERSION`, perché i browser tengono l'immagine per un anno.
