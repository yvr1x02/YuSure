import { NOT_FIELDS } from "./accessibility";
import type { CheerioAPI } from "./html";
import { header, type Page } from "./page";

/*
 * The shape of the scanned page, for the screen that waits for PageSpeed (M6, ADR-0003).
 * Only what the first phase already read, with no request of its own. Title, headings and header
 * values cut to 80 characters, at most 20 headings; images, links and the rest only as counts;
 * never the text of paragraphs.
 */

export const OUTLINE_TEXT_MAX = 80;
export const OUTLINE_HEADINGS_MAX = 20;

export type PageOutline = {
  /** Where the page was read, after redirects. */
  url: string;
  status: number;
  htmlBytes: number;
  headers: { contentType?: string; contentEncoding?: string; cacheControl?: string; server?: string };
  /** Whether the browser builds the content: then the HTML holds almost nothing, and that is the truth to show. */
  clientRendered: boolean;
  /** The rest exists only when the page is HTML. */
  lang?: string;
  title?: string;
  headings?: { level: 1 | 2 | 3; text: string }[];
  counts?: { images: number; links: number; buttons: number; fields: number; scripts: number; stylesheets: number };
};

const cut = (text: string) => (text.length > OUTLINE_TEXT_MAX ? `${text.slice(0, OUTLINE_TEXT_MAX - 1)}…` : text);
const clean = (text: string | undefined) => (text ?? "").replace(/\s+/g, " ").trim();

export function outlineOf(page: Page): PageOutline {
  const headerValue = (name: string) => {
    const value = header(page, name);
    return value ? cut(value) : undefined;
  };
  return {
    url: page.response.url.href,
    status: page.response.status,
    htmlBytes: page.response.body.length,
    headers: {
      contentType: headerValue("Content-Type"),
      contentEncoding: headerValue("Content-Encoding"),
      cacheControl: headerValue("Cache-Control"),
      server: headerValue("Server"),
    },
    clientRendered: page.clientRendered === true,
    ...(page.html && htmlOutline(page.html)),
  };
}

function htmlOutline($: CheerioAPI) {
  // <br> as a space, as for the h1 check: "Autunno<br>2026" reads "Autunno 2026".
  const text = (el: Parameters<typeof $>[0]) => clean($(el).clone().find("br").replaceWith(" ").end().text());
  const headings = $("h1, h2, h3")
    .map((_, el) => ({ level: Number(el.tagName.slice(1)) as 1 | 2 | 3, text: cut(text(el)) }))
    .get()
    .filter((heading) => heading.text)
    .slice(0, OUTLINE_HEADINGS_MAX);
  const title = clean($("head title").first().text());
  const lang = clean($("html").attr("lang"));
  return {
    ...(lang && { lang: cut(lang) }),
    ...(title && { title: cut(title) }),
    headings,
    counts: {
      images: $("img").length,
      links: $("a[href]").length,
      buttons: $('button, [role="button"]').length,
      fields: $("input, select, textarea").filter((_, el) => !NOT_FIELDS.has(($(el).attr("type") ?? "text").toLowerCase())).length,
      scripts: $("script[src]").length,
      stylesheets: $('link[rel~="stylesheet"]').length,
    },
  };
}
