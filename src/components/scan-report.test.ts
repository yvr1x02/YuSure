import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { CATALOG_VERSION } from "@/lib/checks/catalog";
import type { Comparison } from "@/lib/checks/compare";
import { evaluatePageSpeed, type PageSpeedResponse } from "@/lib/checks/pagespeed";
import labOnly from "@/lib/checks/pagespeed-fixtures/anime-tracker-lab.json";
import pageField from "@/lib/checks/pagespeed-fixtures/w3-org-field.json";
import originField from "@/lib/checks/pagespeed-fixtures/wai-demo-origin-field.json";
import osteria from "@/lib/checks/pagespeed-fixtures/visitors-osteria.json";
import type { ScanReport as Report } from "@/lib/checks/scan";
import { visitorsOf, type Visitor } from "@/lib/checks/visitors";
import { scoresOf } from "@/lib/checks/score";

import { changedFrames, ScanReport } from "./scan-report";

const report: Report = {
  url: "https://esempio.it/menu",
  scannedAt: "2026-11-25T12:00:00.000Z",
  results: [
    { id: "https", outcome: "ok", found: ["https://esempio.it/menu (200)"] },
    { id: "httpRedirect", outcome: "problem", found: ["http://esempio.it/menu → 200"] },
    { id: "certificateValid", outcome: "unverified", reason: "timeout", found: ["timeout: test"] },
    { id: "certificateExpiry", outcome: "ok", values: { date: "12 marzo 2027" }, found: ["Scadenza: …"] },
  ],
};

// Scores as saveScan stores them.
const render = (r: Report) => renderToStaticMarkup(createElement(ScanReport, { report: r, scores: scoresOf(r.results) }));
const html = render(report);
const text = html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");

describe("ScanReport", () => {
  it("names the site and the scan time in Italian", () => {
    expect(text).toContain("Risultati per esempio.it");
    expect(text).toContain("25 novembre 2026");
  });

  it("offers the instructions and the AI prompt under Cosa fare when there is something to fix", () => {
    expect(text).toContain("Copia le istruzioni per chi gestisce il sito");
    expect(text).toContain("Scarica le istruzioni");
    expect(text).toContain("Copia un prompt per un assistente AI");
  });

  it("shows each outcome as a word, not only a colour", () => {
    for (const word of ["Ok", "Problema", "Non verificato"]) expect(text).toContain(word);
  });

  it("fills placeholders from the values found", () => {
    expect(text).toContain("Il certificato scade il 12 marzo 2027");
  });

  it("gives the reason when a check could not run", () => {
    expect(text).toContain("Certificato di sicurezza");
    expect(text).toContain("Il sito non ha risposto entro 10 secondi.");
  });

  it("shows the security score and its verdict, partial when a check could not run", () => {
    // https 25 ok, httpRedirect 12 problem, expiry 4 ok: 29 out of 41.
    expect(text).toContain("71 su 100, Da migliorare");
    expect(text).toContain("Punteggio parziale");
  });

  it("lists what to do first, by weight, once per fix, linking to each result", () => {
    const withProblems = render({
      ...report,
      results: [
        { id: "httpRedirect", outcome: "problem", found: [] },
        { id: "mixedContent", outcome: "warning", found: [] },
        { id: "https", outcome: "problem", found: [] },
      ],
    });
    const summary = withProblems.slice(withProblems.indexOf("Cosa fare"), withProblems.indexOf('id="section-'));
    // httpRedirect is fixed where https is: it counts once (summary.ts).
    expect([...summary.matchAll(/href="#check-(\w+)"/g)].map((m) => m[1])).toEqual(["https", "mixedContent"]);
    expect(summary).toContain("Dal pannello dell&#x27;hosting");
    expect(summary).toContain("Pochi minuti");
    expect(withProblems).toContain('id="check-https"');
  });

  it("has no summary without problems, and no score without checks that ran", () => {
    const empty = render({ ...report, results: [{ id: "https", outcome: "unverified", reason: "timeout", found: [] }] });
    expect(empty).not.toContain("Cosa fare");
    expect(empty).toContain("Punteggio non disponibile: troppi controlli non si sono potuti eseguire (1 su 1)");
    expect(empty).not.toContain("Buono");
  });

  it("says when the page checks read the http version", () => {
    const overHttp = render({ ...report, readOverHttp: "http://esempio.it/menu" });
    expect(overHttp).toContain("usano la versione http");
    expect(text).not.toContain("usano la versione http");
  });

  it("shows the saved score, not one computed again", () => {
    const saved = renderToStaticMarkup(
      createElement(ScanReport, { report, scores: { security: { value: 42, partial: false } } }),
    );
    expect(saved).toContain("42");
    expect(saved).not.toContain("71");
  });

  it("says when the report was made with an older catalog of checks", () => {
    const older = renderToStaticMarkup(
      createElement(ScanReport, { report, scores: scoresOf(report.results), catalogVersion: CATALOG_VERSION - 1 }),
    );
    expect(older).toContain("versione precedente dei controlli");
    expect(text).not.toContain("versione precedente dei controlli");
  });

  it("shows SEO and accessibility as sections of their own, each with its score", () => {
    const full = render({
      ...report,
      results: [
        ...report.results,
        { id: "title", outcome: "ok", found: [] },
        { id: "viewport", outcome: "problem", found: [] },
        { id: "imageAlt", outcome: "warning", found: [] },
      ],
    });
    // The chapter number ("01") sits in its own hidden span before the name.
    const sections = [...full.matchAll(/<h2 id="section-(\w+)"[\s\S]*?<\/span>([^<]+)</g)].map((m) => [m[1], m[2]]);
    expect(sections).toEqual([
      ["security", "Sicurezza"],
      ["seo", "SEO"],
      ["accessibility", "Accessibilità"],
    ]);
    const seo = full.slice(full.indexOf('id="section-seo"'), full.indexOf('id="section-accessibility"'));
    expect(seo).toContain('id="check-viewport"');
    // Of the SEO checks in the report, title 18 ok and viewport 18 a problem: 18 out of 36.
    expect(seo).toMatch(/font-extrabold[^"]*">50<\/span>/);
  });

  it("shows only the sections a report has: one of catalog v1 has security alone", () => {
    expect(html).not.toContain('id="section-seo"');
    expect(html).not.toContain('id="section-accessibility"');
  });

  it("orders the urgent problems by their weight in the whole report", () => {
    // noindex: 20 × SEO 25 = 500; httpRedirect: 12 × security 35 = 420; formLabels: 35 × accessibility 15 = 525.
    const urgent = render({
      ...report,
      results: [
        { id: "httpRedirect", outcome: "problem", found: [] },
        { id: "noindex", outcome: "problem", found: [] },
        { id: "formLabels", outcome: "problem", found: [] },
      ],
    });
    const summary = urgent.slice(urgent.indexOf("Cosa fare"), urgent.indexOf('id="section-'));
    expect([...summary.matchAll(/href="#check-(\w+)"/g)].map((m) => m[1])).toEqual(["formLabels", "noindex", "httpRedirect"]);
  });

  it("explains a variant with its own texts", () => {
    const short = render({ ...report, results: [{ id: "title", outcome: "warning", variant: "short", values: { length: "5" }, found: [] }] });
    expect(short).toContain("Il titolo della pagina è molto corto (5 caratteri)");
  });

  it("labels low-weight warnings as Consigliato, in every section, and nothing else", () => {
    const labelled = render({
      ...report,
      results: [
        { id: "csp", outcome: "warning", found: [] },
        { id: "sitemap", outcome: "warning", variant: "missing", found: [] },
        { id: "h1", outcome: "warning", variant: "many", values: { count: "3" }, found: [] },
        { id: "h1", outcome: "warning", variant: "none", found: [] },
        { id: "canonical", outcome: "ok", found: [] },
        { id: "hsts", outcome: "warning", found: [] },
      ],
    });
    const items = [...labelled.matchAll(/<li id="check-(\w+)"[\s\S]*?<\/li>/g)].map((m) => [m[1], m[0].includes("Consigliato<")]);
    expect(items).toEqual([
      ["csp", true],
      ["hsts", false],
      ["sitemap", true],
      ["h1", true],
      ["h1", false],
      ["canonical", false],
    ]);
  });

  it("explains a capped score", () => {
    const capped = renderToStaticMarkup(
      createElement(ScanReport, {
        report: { ...report, results: [...report.results, { id: "noindex", outcome: "problem", found: [] }] },
        scores: { security: { value: 71, partial: true }, seo: { value: 0, partial: false, capped: true } },
      }),
    );
    expect(capped).toContain("Il punteggio non può superare 40");
    expect(html).not.toContain("non può superare");
  });

  it("keeps technical details in a native disclosure", () => {
    // One per result, plus the line that folds the checks that passed.
    expect(html.match(/<summary[^>]*>Dettagli tecnici/g)).toHaveLength(4);
    expect(text).toContain("2 controlli superati");
    expect(text).toContain("http://esempio.it/menu → 200");
  });
});

describe("ScanReport with PageSpeed (M5)", () => {
  const ownAccessibility: Report["results"] = [
    { id: "imageAlt", outcome: "ok", found: [] },
    { id: "formLabels", outcome: "problem", found: [] },
    { id: "accessibleNames", outcome: "ok", found: [] },
  ];
  const firstPhase: Report = { ...report, results: [...report.results, ...ownAccessibility] };
  const complete = (response: PageSpeedResponse) => {
    const { results, summary } = evaluatePageSpeed(response);
    const all = [...firstPhase.results, ...results];
    const props = { report: { ...firstPhase, results: all }, scores: scoresOf(all, summary), pagespeed: summary };
    const markup = renderToStaticMarkup(createElement(ScanReport, props));
    return { markup, text: markup.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ") };
  };

  it("while PageSpeed has not answered: a waiting message, no total", () => {
    const markup = renderToStaticMarkup(createElement(ScanReport, { report: firstPhase, scores: scoresOf(firstPhase.results), pending: true }));
    const pendingText = markup.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ");
    expect(markup).toContain('role="status"');
    expect(pendingText).toContain("Google sta misurando la pagina");
    expect(pendingText).toContain("Google sta ancora controllando la pagina: il punteggio può cambiare.");
    expect(pendingText).not.toContain("Punteggio complessivo");
    // "Aiuto per sistemare" (M8) waits for the list to be final.
    expect(pendingText).not.toContain("Copia le istruzioni per chi gestisce il sito");
    // Performance sits between Sicurezza and Accessibilità (the summary above names sections too).
    expect(markup.indexOf('id="section-security"')).toBeLessThan(markup.indexOf('id="section-performance"'));
    expect(markup.indexOf('id="section-performance"')).toBeLessThan(markup.indexOf('id="section-accessibility"'));
    expect(pendingText).toContain("La velocità si sta ancora misurando");
  });

  it("once complete: performance from Lighthouse, real users' note, total and the accessibility mean", () => {
    const { text } = complete(originField);
    expect(text).toContain("Il punteggio è quello di Lighthouse");
    expect(text).toContain("Tempi da dati di utenti reali di tutto il sito, non di questa pagina");
    expect(text).toContain("Punteggio complessivo");
    // Lighthouse 50, HTML checks 65 (form labels lost 35).
    expect(text).toContain("Il punteggio è la media fra quello di Lighthouse (50) e quello dei controlli di YuSure sull'HTML (65).");
    expect(text).toContain("Alcuni testi si distinguono poco dallo sfondo");
  });

  it("while waiting, draws the page from its outline and says what Google does, without percentages", () => {
    const outline = {
      url: "https://esempio.it/menu",
      status: 200,
      htmlBytes: 5120,
      headers: { contentType: "text/html", server: "nginx" },
      clientRendered: false,
      title: "Trattoria da Mario",
      headings: [{ level: 1 as const, text: "Cucina toscana" }, { level: 2 as const, text: "Il menu" }],
      counts: { images: 3, links: 12, buttons: 1, fields: 2, scripts: 4, stylesheets: 1 },
    };
    const markup = renderToStaticMarkup(
      createElement(ScanReport, { report: { ...firstPhase, outline }, scores: scoresOf(firstPhase.results), pending: true }),
    );
    const waiting = markup.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");
    for (const text of ["Trattoria da Mario", "Cucina toscana", "Il menu", "3 immagini · 12 link", "nginx", "Rallenta il processore di 4 volte"]) {
      expect(waiting).toContain(text);
    }
    expect(waiting).toContain("Metti in pausa l'animazione");
    expect(waiting).not.toMatch(/\d+ ?%/);
  });

  it("on arrival shows Lighthouse's frames with their time, then the score bar", () => {
    const frames = [500, 1000].map((timing) => ({ timing, data: `data:image/jpeg;base64,${timing}` }));
    const { results, summary } = evaluatePageSpeed(labOnly);
    const all = [...firstPhase.results, ...results];
    const markup = renderToStaticMarkup(
      createElement(ScanReport, { report: { ...firstPhase, results: all }, scores: scoresOf(all, summary), pagespeed: { ...summary, frames } }),
    );
    expect(markup).toContain('alt="La pagina dopo 0,5 s"');
    expect(markup).toContain('alt="La pagina dopo 1,0 s"');
    // Every score has its bar; the performance one waits for the frames.
    expect(markup.match(/class="bar-fill/g)?.length).toBeGreaterThanOrEqual(4);
    expect(markup).toContain("animation-delay:540ms");
  });

  it("says at the top when the page is the site's error page", () => {
    const markup = renderToStaticMarkup(createElement(ScanReport, { report: { ...firstPhase, errorStatus: 404 }, scores: scoresOf(firstPhase.results) }));
    expect(markup.replace(/&#x27;/g, "'")).toContain(
      "Questa pagina risponde con errore 404: stai analizzando la pagina di errore del sito, non un contenuto. Controlla l'indirizzo.",
    );
    expect(complete(pageField).text).not.toContain("risponde con errore");
  });

  it("fills placeholders in explanations too", () => {
    expect(complete(pageField).text).toContain("Dopo un tocco o un clic, chi visita vede la reazione entro 101 ms.");
    const { text } = complete(labOnly);
    expect(text).toContain("Nel test di Google la pagina è rimasta occupata per 5 ms in tutto");
    expect(text).not.toMatch(/\{\w+\}/);
  });

  it("without real users' data says the times are from Google's simulated phone", () => {
    const { text } = complete(labOnly);
    expect(text).toContain("Tempi misurati da Google su un telefono simulato");
    expect(text).toContain("Il sito ha troppo poco traffico per avere dati di utenti reali");
    expect(text).toContain("Il sito manda codice pensato per browser vecchi");
  });

  it("gives every opportunity its own anchor, and Lighthouse's title when the catalog has no text", () => {
    const { markup, text } = complete(pageField);
    const ids = [...markup.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual(expect.arrayContaining(["check-opportunity-cache-insight", "check-opportunity-unminified-css"]));
    expect(text).toContain("Minimizza CSS");
  });
});

describe("Chi entra (M9)", () => {
  const restaurant = visitorsOf(osteria.lighthouseResult.entities, osteria.lighthouseResult.audits)!;
  const summary = { performance: 90, accessibility: 90, data: "lab" as const };
  const section = (props: object) => {
    const markup = renderToStaticMarkup(createElement(ScanReport, { report, scores: scoresOf(report.results), ...props }));
    const start = markup.indexOf('aria-labelledby="section-visitors"');
    const own = start === -1 ? "" : markup.slice(start, markup.indexOf("Un progetto di"));
    return { own, text: own.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ") };
  };
  const withVisitors = (visitors: Visitor[]) => section({ pagespeed: { ...summary, visitors } });

  it("lists who came in, in order, each with its card, and no outcome or chapter number", () => {
    const { own, text } = withVisitors(restaurant);
    expect(text).toContain("5 servizi di altre aziende, prima di qualsiasi clic.");
    expect([...own.matchAll(/wrap-anywhere">([^<]+)</g)].map((m) => m[1])).toEqual(["Google Fonts", "Google Tag Manager", "Cookie-Script", "Facebook", "Google Analytics"]);
    for (const part of ["0,2 s", "313 kB", "connect.facebook.net", "Portiere", "Qualcuno legge davvero queste statistiche?"]) expect(text).toContain(part);
    expect(text).not.toMatch(/Problema|Attenzione|GDPR|\{\w+\}/);
    expect(own).not.toContain("status-");
  });

  it("one, none, too many, or without times: each says so", () => {
    expect(withVisitors(restaurant.slice(0, 1)).text).toContain("1 servizio di un'altra azienda");
    expect(withVisitors([]).text).toContain("Nessun servizio di altre aziende");
    expect(withVisitors(Array.from({ length: 40 }, () => restaurant[0])).text).toContain("Almeno 40 servizi");
    expect(withVisitors(restaurant).text).not.toContain("Questa volta Google");
    expect(withVisitors([{ ...restaurant[0], arrival: null }]).text).toContain("Questa volta Google non ha dato tutti gli orari");
  });

  it("shows the house when it has a picture, described in words, and never while waiting", () => {
    const house = { houseSrc: "/report/x/casa.png" };
    const full = section({ ...house, pagespeed: { ...summary, visitors: restaurant } });
    expect(full.own).toContain('src="/report/x/casa.png"');
    expect(full.own).toContain("con 5 personaggi");
    expect(full.text).toContain("Guarda gli arrivi");
    // Nobody: the empty house, with nothing to play or to enlarge.
    const empty = section({ ...house, pagespeed: { ...summary, visitors: [] } });
    expect(empty.own).toContain("con un gatto sul tappeto");
    expect(empty.own).not.toContain("<button");
    expect(section({ ...house, pagespeed: { ...summary, visitors: [{ ...restaurant[0], arrival: null }] } }).text).not.toContain("Guarda gli arrivi");
    expect(section({ ...house, pending: true }).own).not.toContain("casa.png");
  });

  it("escapes names, which come from outside", () => {
    expect(withVisitors([{ ...restaurant[0], name: "<img src=x>" }]).own).not.toContain("<img src=x");
  });

  it("while waiting says so; when PageSpeed failed gives the reason, never an empty list", () => {
    expect(section({ pending: true }).text).toContain("tra poco si vede chi arriva");
    const failed = evaluatePageSpeed({});
    const { text } = section({ report: { ...report, results: [...report.results, ...failed.results] }, pagespeed: failed.summary });
    expect(text).toContain("Non verificato. Non è stato possibile vedere chi entra.");
    expect(text).not.toContain("Nessun servizio");
  });

  it("is absent on reports made before M9", () => {
    expect(section({ pagespeed: summary }).own).toBe("");
    expect(section({}).own).toBe("");
  });
});

describe("Dall'ultima volta (M10)", () => {
  const comparison: Comparison = {
    since: "2026-12-03T10:41:00.000Z",
    total: { before: 72, after: 80 },
    sections: [{ section: "security", before: 60, after: 81 }],
    better: [{ id: "https", outcome: "ok", found: [] }],
    worse: [{ id: "httpRedirect", outcome: "problem", found: [] }],
    visitors: { arrived: ["pbstck.com"], left: [{ name: "Hotjar", category: "analytics", hosts: ["hotjar.com"], arrival: 1, bytes: 1 }] },
  };
  const visitors: Visitor[] = [{ name: "pbstck.com", category: null, hosts: ["cdn.pbstck.com"], arrival: 10, bytes: 1 }];
  const show = (props: object) => {
    const markup = renderToStaticMarkup(
      createElement(ScanReport, { report, scores: scoresOf(report.results), pagespeed: { performance: 90, accessibility: 90, data: "lab", visitors }, ...props }),
    );
    return { markup, text: markup.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ") };
  };

  it("tells what changed in words, not only with colours and arrows", () => {
    const { markup, text } = show({ comparison });
    expect(text).toContain("Cosa è cambiato rispetto alla scansione del 3 dicembre 2026.");
    expect(text).toMatch(/Complessivo prima 72 ↗ adesso 80/);
    expect(text).toMatch(/Migliorato Il sito/);
    expect(text).toContain("Peggiorato");
    expect(markup).toContain('href="#check-httpRedirect"');
    expect(text).toContain("Nuovi in casa: Pubstack.");
    expect(text).toContain("Non si sono più visti: Hotjar.");
    // The same new guest is marked in the list.
    expect(text).toContain("Pubblicitario Nuovo");
    expect(text).not.toMatch(/\{\w+\}/);
  });

  it("says so when nothing changed, and is absent without a previous scan", () => {
    const same = show({ comparison: { since: comparison.since, sections: [], better: [], worse: [], visitors: { arrived: [], left: [] } } }).text;
    expect(same).toContain("Nessun cambiamento rispetto alla scansione del 3 dicembre 2026.");
    expect(same).not.toContain("Migliorato");
    expect(show({}).text).not.toContain("Dall'ultima volta");
  });
});

describe("Signature", () => {
  it("ends the report with a neutral signature, without inviting to propose work", () => {
    expect(html).toContain('href="https://github.com/yvr1x02"');
    expect(text).toContain("Un progetto di Yuri Impellizzeri");
    expect(text).not.toMatch(/contattami|preventivo/i);
  });
});

describe("Filmstrip", () => {
  it("keeps only the frames where the page changed", () => {
    const frames = [
      { timing: 400, data: "a" },
      { timing: 800, data: "a" },
      { timing: 1200, data: "b" },
      { timing: 1600, data: "b" },
      { timing: 2000, data: "c" },
    ];
    expect(changedFrames(frames).map((f) => f.timing)).toEqual([400, 1200, 2000]);
    expect(changedFrames(frames.slice(0, 2))).toHaveLength(1);
  });
});
