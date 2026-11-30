import { describe, expect, it } from "vitest";

import { OUTLINE_HEADINGS_MAX, OUTLINE_TEXT_MAX, outlineOf } from "./outline";
import { testPage } from "./test-page";

const html = (head: string, body: string) => `<!doctype html><html lang="it"><head>${head}</head><body>${body}</body></html>`;

describe("outlineOf", () => {
  it("keeps the shape of the page: title, headings in order, counts and the headers read", () => {
    const page = testPage(
      { "content-encoding": "br", "cache-control": "max-age=60", server: "nginx" },
      html(
        '<title>Trattoria da Mario</title><link rel="stylesheet" href="/a.css"><script src="/a.js"></script>',
        `<h1>Da Mario<br>dal 1962</h1><h2>Menu</h2><h4>Non conta</h4><h3>Primi</h3>
         <img src="/1.jpg" alt="Sala"><img src="/2.jpg">
         <a href="/menu">Menu</a><a href="/prenota">Prenota</a><a name="ancora">senza href</a>
         <button>Invia</button><div role="button">Apri</div>
         <form><input name="nome"><input type="hidden" name="t"><select></select><textarea></textarea><input type="submit"></form>`,
      ),
    );
    expect(outlineOf(page)).toEqual({
      url: "https://esempio.it/",
      status: 200,
      htmlBytes: page.response.body.length,
      headers: { contentType: "text/html; charset=utf-8", contentEncoding: "br", cacheControl: "max-age=60", server: "nginx" },
      clientRendered: false,
      lang: "it",
      title: "Trattoria da Mario",
      headings: [
        { level: 1, text: "Da Mario dal 1962" },
        { level: 2, text: "Menu" },
        { level: 3, text: "Primi" },
      ],
      counts: { images: 2, links: 2, buttons: 2, fields: 3, scripts: 1, stylesheets: 1 },
    });
  });

  it("cuts title, headings and header values to 80 characters, and keeps at most 20 headings", () => {
    const long = "Pizza ".repeat(30);
    const headings = Array.from({ length: 30 }, (_, i) => `<h2>Sezione ${i + 1}</h2>`).join("");
    const outline = outlineOf(testPage({ server: "x".repeat(200) }, html(`<title>${long}</title>`, `<h1>${long}</h1>${headings}`)));

    expect(outline.title).toHaveLength(OUTLINE_TEXT_MAX);
    expect(outline.title?.endsWith("…")).toBe(true);
    expect(outline.headings).toHaveLength(OUTLINE_HEADINGS_MAX);
    expect(outline.headings?.[0].text).toHaveLength(OUTLINE_TEXT_MAX);
    expect(outline.headings?.at(-1)?.text).toBe("Sezione 19");
    expect(outline.headers.server).toHaveLength(OUTLINE_TEXT_MAX);
  });

  it("never keeps the text of paragraphs, nor image addresses or link targets", () => {
    const outline = outlineOf(
      testPage({}, html("", '<h1>Ciao</h1><p>Testo segreto del paragrafo</p><img src="/foto-privata.jpg" alt="Foto di Anna"><a href="/area-riservata">Entra</a>')),
    );
    const saved = JSON.stringify(outline);
    for (const text of ["Testo segreto", "foto-privata", "Foto di Anna", "area-riservata", "Entra"]) expect(saved).not.toContain(text);
    expect(outline.counts).toMatchObject({ images: 1, links: 1 });
  });

  it("says when the browser builds the page, with the little the HTML holds", () => {
    const outline = outlineOf(testPage({}, html('<script src="/app.js"></script>', '<div id="root"></div>')));
    expect(outline).toMatchObject({ clientRendered: true, headings: [], counts: { scripts: 1, images: 0 } });
  });

  it("keeps only the response facts when the page is not HTML", () => {
    const outline = outlineOf(testPage({ "content-type": "application/pdf" }, "%PDF-1.7"));
    expect(outline).toEqual({
      url: "https://esempio.it/",
      status: 200,
      htmlBytes: 8,
      headers: { contentType: "application/pdf" },
      clientRendered: false,
    });
  });
});
