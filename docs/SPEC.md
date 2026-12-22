# SPEC — YuSure v1

**Stato:** approvata (decisioni del 2026-11-25)

## Obiettivo

Uno scanner che analizza un sito web e produce un report comprensibile da chi il sito lo possiede, non solo da uno sviluppatore. Serve a due cose:

1. **Portfolio:** mostrare lavoro di backend, sicurezza applicativa e cura del frontend.
2. **Lavoro reale:** dare a un titolare (negozio, ristorante) un report con i problemi del suo sito, da cui parte una proposta.

Pubblico del report: prima il titolare, poi lo sviluppatore. Ogni risultato ha una frase semplice e, sotto, i dettagli tecnici apribili.

## Ambito della v1

- **Solo italiano.** L'inglese è previsto dopo la v1.
- **Nessun account.** Chiunque può scansionare un sito; ogni report ha un link pubblico non indovinabile.
- **Una pagina sola:** si analizza l'indirizzo inserito, più `robots.txt` e `sitemap.xml` del dominio. Nessuna esplorazione delle altre pagine.
- **Solo controlli passivi** (ADR-0002).

## Schermate

### 1. Home

- Campo per l'indirizzo e pulsante "Analizza". Si accetta anche senza `https://` (`trattoriadamario.it`).
- Una riga che spiega cosa fa YuSure e che non forza nulla, con link a "Come funziona".
- Errori comprensibili: indirizzo non valido, sito non raggiungibile, troppe scansioni.

### 2. Report (`/report/[id]`)

- In testa: dominio, data della scansione, **punteggio da 0 a 100** e giudizio a parole ("Buono", "Da migliorare", "Critico").
- Quattro sezioni: **Sicurezza, Performance, SEO, Accessibilità**, ognuna con il suo punteggio.
- Per ogni controllo:
  - esito: ok, attenzione, problema, oppure "non verificato" con il motivo;
  - frase per il titolare (cosa significa e perché conta);
  - "Dettagli tecnici" apribile: valori letti, cosa ci si aspettava, link alla documentazione (MDN o web.dev; per `robots.txt`, sitemap e dati strutturati la documentazione di Google Search, per Open Graph ogp.me: *deviazione proposta in M4, da approvare*).
- I problemi gravi compaiono per primi in un riepilogo "Da sistemare subito".
- I risultati che arrivano dopo (Performance, ADR-0003) mostrano uno stato di caricamento e si completano da soli.
- Se la pagina risponde con un errore (4xx o 5xx), i controlli e Lighthouse la analizzano lo stesso, perché è ciò che vede chi apre quell'indirizzo, ma in testa al report c'è un avviso: "Questa pagina risponde con errore {status}: stai analizzando la pagina di errore del sito, non un contenuto. Controlla l'indirizzo." (deciso in M5).
- Pulsante "Copia link" del report e "Rifai la scansione" (soggetto alla cache di 24 ore).
- Sotto "Cosa fare", a report completo e con qualcosa da sistemare: "Copia le istruzioni per chi gestisce il sito" (anche da scaricare) e "Copia un prompt per un assistente AI", calcolati dal catalogo (M8).
- Dopo "Cosa fare", se la stessa pagina ha già una scansione completa, **"Dall'ultima volta"**: punteggi e controlli migliorati o peggiorati, servizi nuovi e servizi non più visti (M10, ADR-0006).
- Dopo le quattro sezioni, senza numero né punteggio, **"Chi entra"**: i servizi di altre aziende che la pagina chiama, in ordine di arrivo, ognuno con una scheda che dice cosa fa e cosa chiedere a chi gestisce il sito (M9, ADR-0005). Sopra l'elenco la casa in pixel art con gli ospiti, il replay degli arrivi su richiesta e lo zoom sulle stanze (`docs/DESIGN.md`, "La casa"). L'anteprima del link di un report mostra la sua casa.
- In fondo, discreta, una firma neutra: "Un progetto di Yuri Impellizzeri", con link al portfolio. Nessun invito a proporre lavori finché YuSure è sul piano Hobby di Vercel (ADR-0003).

### 3. Come funziona (`/come-funziona`)

Cosa controlla YuSure, cosa **non** fa (niente test attivi, niente accessi, niente ricerca di file nascosti) e cosa si salva (ADR-0003).

## I controlli della v1

Il peso di ogni controllo e le soglie stanno nel catalogo dei controlli nel codice; qui c'è l'elenco e la gravità predefinita.

Regole comuni (decise in M1):

- **Quale versione si analizza.** Sempre `https://` più il percorso inserito, anche se l'indirizzo è scritto con `http://`; `http://` serve al controllo del redirect. Se `https` non risponde o il certificato non è valido, i controlli sulla pagina (header, HTML) usano la versione `http://` e il report lo dice in una nota. "Non verificato" solo se non risponde nessuna delle due.
  Dettagli decisi in M2: "non risponde" vuol dire connessione rifiutata, chiusa dal sito prima di rispondere o fallita, oppure tempo scaduto; se `https` ha risposto ma la pagina non si legge (oltre 2 MB, formato illeggibile) non si ripiega. Si usa l'ultima risposta della catena `http://` già letta per il redirect, senza richieste in più; se la catena porta a `https://`, nessuna pagina è leggibile. Anche una pagina `https` che rimanda a `http://` conta come letta in http. Con la pagina letta in http, HSTS e contenuto misto risultano non verificati: valgono solo per la versione protetta.
- **Ogni difetto si conta una volta.** Un certificato non valido o scaduto è un problema solo per "Certificato valido": "Il sito risponde in HTTPS" resta ok e la scadenza non si valuta. Se la porta 443 è chiusa, il problema è di "Il sito risponde in HTTPS" e i controlli sul certificato risultano non verificati.
- **Tempo massimo.** Ogni richiesta ha 10 secondi (ADR-0002) e la scansione intera 30: allo scadere, i controlli non finiti risultano "non verificato" con il motivo.

### Sicurezza

| Controllo | Come | Gravità se manca |
|---|---|---|
| Il sito risponde in HTTPS | Richiesta a `https://`: basta una risposta, anche con un certificato rifiutato. Porta 443 che rifiuta la connessione: problema. Connessione chiusa dal sito prima di qualsiasi risposta (`ECONNRESET`, `EPIPE`, `ECONNABORTED`, durante l'handshake TLS o subito dopo): problema se `http://` sullo stesso host risponde, altrimenti non verificato (deciso in M3). Tempo scaduto: non verificato | Problema |
| Da `http://` si arriva a `https://` | Richiesta a `http://`; i redirect si seguono uno alla volta finché restano su `http://`, al massimo 5: ok se la catena arriva a `https://` con 301/308 (o 302/307). Porta 80 che rifiuta la connessione: attenzione; nessuna risposta entro il tempo: non verificato | Problema |
| Certificato valido | Connessione TLS: emesso per il dominio, non scaduto | Problema |
| Scadenza del certificato | Meno di 14 giorni: attenzione. Già scaduto: conta solo in "Certificato valido" | Attenzione |
| Nessun contenuto misto | Nell'HTML di una pagina `https`, risorse caricate da `http://` (anche tramite `<base>`). Script, stili, iframe, `object` ed `embed`: problema; immagini, video, audio e icone: attenzione. Con `upgrade-insecure-requests` nella CSP: ok, con le risorse elencate nei dettagli. Vedi "Limiti noti" | Problema per script e stili, attenzione per immagini |
| `Strict-Transport-Security` | Header presente, `max-age` di almeno 6 mesi (15768000 secondi); con header ripetuti vale il primo | Attenzione |
| `Content-Security-Policy` | Header presente, oppure `<meta http-equiv="Content-Security-Policy">` (dettagli: "CSP via meta"). *Deviazione approvata in M2: la SPEC chiedeva solo l'header; il meta conta perché i browser lo applicano.* `Report-Only` non conta | Consigliato |
| Protezione dal clickjacking | `X-Frame-Options` (`DENY` o `SAMEORIGIN`) oppure `frame-ancestors` nell'header CSP; nel `<meta>` non conta, perché i browser la ignorano | Attenzione |
| `X-Content-Type-Options: nosniff` | Header presente con quel valore | Consigliato |
| `Referrer-Policy` | Header presente | Consigliato |
| `Permissions-Policy` | Header presente | Consigliato |
| Cookie | Per ogni `Set-Cookie`: `Secure`, `HttpOnly`, `SameSite`. Nei dettagli il nome del cookie, mai il valore | Attenzione |
| Versioni esposte | `Server` o `X-Powered-By` con un numero di versione | Attenzione |

"Consigliato" pesa poco: l'assenza della CSP su un piccolo sito è normale e non deve far crollare il punteggio.

### Limiti noti

- **CSS:** il controllo del contenuto misto non legge gli `url(http://…)` nel CSS, quindi sfuggono sfondi e font caricati senza https. Nei fogli di stile esterni leggerli vorrebbe dire scaricare altri file, fuori dalle richieste previste (ADR-0002); nei blocchi `<style>` e negli attributi `style`, che sono già nell'HTML, è un limite del controllo attuale.

### Performance

Dall'API di PageSpeed Insights (Lighthouse), per mobile:

- punteggio Performance di Lighthouse;
- **LCP** (buono ≤ 2,5 s), **CLS** (buono ≤ 0,1) dai dati di laboratorio;
- **INP** (buono ≤ 200 ms) e i valori reali solo se l'API restituisce i dati degli utenti di Chrome; se mancano, il report lo dice;
- le 3 opportunità di miglioramento con il risparmio maggiore.

Regole decise in M5 (soglie in `src/lib/checks/pagespeed.ts`, testi nel catalogo):

- **Dati di utenti reali o di laboratorio.** Se il Chrome UX Report ha LCP, CLS e INP (75° percentile, anche di tutto il sito quando la pagina da sola non basta), i tre tempi vengono da lì, con la nota "dati di utenti reali". Se ne manca anche uno, LCP e CLS vengono dal laboratorio di Lighthouse, INP è "non verificato" (troppo poco traffico per avere dati reali) e al suo posto c'è il **TBT**. Field e laboratorio non si mescolano.
- **Soglie:** quelle di web.dev, con "attenzione" fino al limite di "da migliorare" e "problema" oltre: LCP 2,5 / 4 s, CLS 0,1 / 0,25, INP 200 / 500 ms; per il TBT quelle di Lighthouse, 200 / 600 ms.
- **Opportunità:** gli audit di Lighthouse non superati (punteggio sotto 0,9) che stimano un risparmio di tempo su LCP, FCP o TBT; si mostrano le 3 con il risparmio maggiore, come "Consigliato". Per le 8 più frequenti la frase è nel catalogo, per le altre si usa il titolo italiano di Lighthouse.
- **Dati dell'intero sito:** quando per la pagina da sola i dati di utenti reali non bastano, PageSpeed dà quelli di tutto il sito (`origin_fallback`). Valgono come dati reali, ma la nota nel report dice chiaramente che riguardano tutto il sito e non questa pagina.
- **Se PageSpeed smette di dare i dati reali:** nella pagina "Get Started" dell'API ([fonte](https://developers.google.com/speed/docs/insights/v5/get-started), "Last updated 2025-08-28 UTC", letta il 2026-11-30) Google scrive "We plan to discontinue including real-world data from the Chrome User Experience Report in this API.", senza una data per la rimozione. Se succede, il report passa da solo ai dati di laboratorio.

### SEO

| Controllo | Gravità se manca |
|---|---|
| `<title>` presente, 10–60 caratteri | Problema se manca, attenzione se fuori misura |
| `<meta name="description">`, 50–160 caratteri | Attenzione |
| `<meta name="viewport">` | Problema |
| `<html lang>` | Attenzione |
| Un solo `<h1>` | Attenzione se manca, consigliato se ce n'è più di uno |
| Tag Open Graph (`og:title`, `og:description`, `og:image`) | Consigliato |
| `link rel="canonical"` | Consigliato |
| `robots.txt` raggiungibile e che non blocca tutto | Attenzione se manca; problema se blocca tutto o risponde 5xx |
| `sitemap.xml` raggiungibile (anche se indicata in `robots.txt`) | Consigliato |
| Dati strutturati schema.org (JSON-LD) | Consigliato |
| La pagina non è esclusa dai motori (`noindex`) | Problema |

Regole decise in M4:

- **Pesi** (sommano a 100): `noindex` 20, title 18, viewport 18, `robots.txt` 11, description 10, lang 6, `h1` 6, sitemap 3, canonical 3, Open Graph 3, dati strutturati 2. Sitemap 3 e `robots.txt` 11 sono un ribilanciamento proposto da Claude per la soglia dei consigliati (prima 4 e 10), approvato in M4.
- **`h1`:** se manca, attenzione; se ce n'è più di uno, consigliato: la variante ha peso 3, perché Google li gestisce senza problemi ma un solo titolo principale aiuta chi usa un lettore di schermo.
- I controlli SEO valgono anche sulla pagina letta in http: quello che legge Google non dipende da https.
- **title e description:** si contano i caratteri come li vede chi legge (un'emoji è un carattere). Senza title: problema; fuori misura: attenzione. Description mancante, corta o lunga: attenzione, con un testo per ogni caso.
- **`noindex`:** `noindex` o `none` in `<meta name="robots">`, in `<meta name="googlebot">` o nell'header `X-Robots-Tag`, anche con il prefisso `googlebot:`; quelli rivolti ad altri crawler non contano.
- **`robots.txt`:** si legge dall'host della pagina, dopo i redirect. Vale il gruppo di Googlebot, altrimenti quello di `*`. "Blocca tutto" se ha `Disallow: /` (o `/*`) e nessun `Allow` con un percorso: **problema** (deciso in M4), e il punteggio SEO non supera 40 (vedi "Punteggio"). Se risponde 4xx: attenzione, come se mancasse (Google allora visita tutto). Se risponde 5xx: **problema**, con un testo dedicato: Google smette di visitare il sito per 12 ore e poi, fino a 30 giorni, usa l'ultima copia buona del file. Se risponde 429 (il sito chiede di rallentare, forse solo a YuSureBot) o la richiesta non riesce: non verificato. Un gruppo `User-agent` finisce solo con una regola `Allow`/`Disallow`, non con `Sitemap`; `Googlebot/1.2` e `googlebot*` valgono come `googlebot`. Fonte: [How Google interprets the robots.txt specification](https://developers.google.com/search/docs/crawling-indexing/robots/robots_txt), letta il 2026-11-26.
- **Sitemap:** la prima riga `Sitemap:` di `robots.txt` con un indirizzo http(s), altrimenti `/sitemap.xml`; una sola richiesta. Ok se risponde 200 con `<urlset>` o `<sitemapindex>` (anche compressa con gzip); un'altra risposta è un'attenzione, con un testo diverso se l'indirizzo risponde con qualcosa che non è una sitemap.
- **Dati strutturati:** almeno un blocco JSON-LD leggibile; se ci sono ma nessuno si legge, attenzione con un testo dedicato.

### Accessibilità

- Dall'HTML: immagini senza `alt`, campi dei form senza etichetta, link e pulsanti senza testo.
- Da Lighthouse (stessa chiamata della Performance): punteggio Accessibilità e i controlli falliti, compreso il contrasto. Decisi in M5: il contrasto è un controllo a sé (1–2 elementi attenzione, da 3 problema); gli altri audit falliti stanno in un unico controllo con l'elenco nei dettagli tecnici (1–2 attenzione, da 3 problema).
- Deciso in M7, dalla prova su un negozio reale: gli audit di Lighthouse che ripetono i controlli dall'HTML (`image-alt` per le immagini, `label` e `select-name` per i campi, `button-name` e `link-name` per link e pulsanti) correggono quei controlli, perché guardano la pagina finita, compresi nomi ed etichette aggiunti da JavaScript. Quando Lighthouse li ha eseguiti tutti, l'esito del controllo è il suo (stesse soglie, campi sempre problema), con nei dettagli la riga di Lighthouse e quella letta dall'HTML; altrimenti resta quello dell'HTML. Quegli audit non si ripetono nel controllo "gli altri audit".

Regole decise in M4, per la parte dall'HTML:

- **Pesi** dei controlli dall'HTML (sommano a 100): immagini 35, etichette dei campi 35, link e pulsanti 30. I controlli letti da Lighthouse non pesano: conta il punteggio di Lighthouse (sotto, "Punteggio").
- **Immagini senza `alt`:** 1–2 attenzione, da 3 problema. `alt=""` è giusto per le immagini decorative; non si contano quelle con `role="presentation"` o `"none"` o dentro `aria-hidden="true"`.
- **Campi senza etichetta:** anche uno solo è un problema. Contano `<label for>`, la `<label>` che contiene il campo, `aria-label`, `aria-labelledby` e `title`; il placeholder no. Pulsanti e campi nascosti non sono campi.
- **Link e pulsanti senza nome** (`a[href]`, `button`, `role="button"`): 1–2 attenzione, da 3 problema. Il nome viene dal testo, da `aria-label`, `aria-labelledby`, `title`, da un'immagine con `alt` o dal `<title>` di un SVG.

### Pagine costruite nel browser

Decise in M4. Una pagina con un contenitore dell'app vuoto (`#root`, `#app`, `#__next`, `#__nuxt`, `#___gatsby`, `#svelte`, `app-root`), almeno uno script e meno di 200 caratteri di testo visibile (senza script, stili, `<noscript>` e `<template>`) si costruisce nel browser. I controlli sul contenuto (`h1` e i tre di accessibilità) risultano "non verificato" con il motivo "La pagina si costruisce nel browser con JavaScript: YuSure non riesce a leggerne il contenuto. Non è un difetto del sito, è un limite di questa analisi."; title, meta, header, `robots.txt` e sitemap restano controllati. La soglia è fissata da test su pagine di prova (React CSR vuota, Next con SSR, pagina statica, casi limite).

## Punteggio

- Ogni sezione va da 0 a 100: si parte da 100 e si toglie il peso dei controlli non superati, secondo l'esito: un problema toglie tutto il peso, un'attenzione metà. I pesi stanno nel catalogo; quelli di Sicurezza sommano a 100.
- Formula (decisa in M2): `arrotonda(100 × (pesi verificati − punti persi) ÷ pesi verificati)`, dove "pesi verificati" è la somma dei pesi dei controlli non "non verificati". Esempio: 19 punti persi su 100 danno 81; se il controllo del redirect (peso 12) non si può eseguire, 19 su 88 danno 78, parziale.
- Performance e Accessibilità usano il punteggio di Lighthouse, corretto dai controlli propri dove ci sono. Deciso in M5: la Performance è il punteggio di Lighthouse; l'Accessibilità è la media fra il punteggio di Lighthouse e quello dei controlli dall'HTML, arrotondati, con una riga nel report che lo dice. Se i controlli dall'HTML non hanno punteggio (pagina costruita nel browser), vale solo Lighthouse; se Lighthouse non ne dà, restano i controlli dall'HTML, con il punteggio parziale.
- Il punteggio totale è la media pesata delle quattro sezioni: Sicurezza 35%, Performance 25%, SEO 25%, Accessibilità 15%. Si calcola dai punteggi delle sezioni già arrotondati; una sezione senza punteggio esce dalla media, i pesi delle altre si ricalcolano e il totale è parziale. Se le sezioni con un punteggio pesano meno della metà (meno di 50 su 100), niente totale. Si mostra da M5, quando PageSpeed ha risposto (non sui report precedenti né durante l'attesa), e si calcola quando il report si apre dai punteggi delle sezioni salvati.
- I controlli "non verificati" non contano: il punteggio si calcola sugli altri e il report dice che è parziale.
- **Tetto della SEO** (deciso in M4): con `noindex`, o con un `robots.txt` che blocca tutto, il punteggio SEO non supera 40 (Critico), qualunque sia il resto, e il report spiega perché sotto il punteggio. Un punteggio già più basso resta com'è. Le regole stanno in `SCORE_CAPS` nel catalogo.
- **Copertura minima** (decisa in M3): se i controlli verificati di una sezione pesano meno della metà del peso totale della sezione, la sezione non ha né punteggio né giudizio. Il report scrive "Punteggio non disponibile" con il motivo: quanti controlli non si sono potuti eseguire, su quanti. Esattamente la metà basta. Caso che l'ha fatta nascere: `neverssl.com` il 2026-11-26, con https che chiude la connessione e http in timeout, aveva verificati solo i due controlli sul certificato (24 su 100) e risultava "100, Buono".
- Giudizio, sul numero arrotondato: 90–100 Buono, 60–89 Da migliorare, sotto 60 Critico.
- "Consigliato" non è un esito: nel report è un'attenzione con un peso basso. Gli esiti restano quattro.
- **Etichetta "Consigliato"** (decisa in M4): un'attenzione di peso fino a 3 (soglia `RECOMMENDED_MAX_WEIGHT` nel catalogo) mostra "Consigliato" sotto "Attenzione", uguale in tutte le sezioni; i testi non cominciano con "Consigliato". Una variante può avere un peso suo, che sostituisce quello del controllo nei punti persi (oggi solo `h1` con più titoli). Con la soglia a 3 l'etichetta combacia con la gravità "Consigliato" di questa SPEC: CSP, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, sitemap, canonical, Open Graph e dati strutturati.

## Fuori dalla v1

- Inglese.
- PDF del report.
- Account e storico delle proprie scansioni. Il confronto con la scansione precedente è arrivato con M10.
- Analisi di più pagine dello stesso sito.
- Qualsiasi controllo attivo (ADR-0002).
