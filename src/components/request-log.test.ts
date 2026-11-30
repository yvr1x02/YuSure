import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { addressOf, RequestLog } from "./request-log";

describe("addressOf", () => {
  it("reads what the user typed like the server: https when there is no scheme", () => {
    expect(addressOf("  Trattoriadamario.it/menu ")?.href).toBe("https://trattoriadamario.it/menu");
    expect(addressOf("http://esempio.it")?.href).toBe("http://esempio.it/");
  });

  it("gives nothing for what is not a web address", () => {
    for (const typed of ["", "   ", "ftp://esempio.it", "http://"]) expect(addressOf(typed)).toBeUndefined();
  });
});

describe("RequestLog", () => {
  it("lists the requests YuSure always makes, with the real address and never as done", () => {
    const text = renderToStaticMarkup(createElement(RequestLog, { address: new URL("https://esempio.it/menu") }))
      // <wbr> only marks where an address may wrap: it is not a space.
      .replace(/<wbr\/>/g, "")
      .replace(/<[^>]+>/g, " ");
    for (const request of [
      "GET https://esempio.it/menu",
      "GET http://esempio.it/menu",
      "TLS esempio.it:443",
      "GET https://esempio.it/robots.txt",
      "GET https://esempio.it/sitemap.xml",
    ]) {
      expect(text).toContain(request);
    }
    expect(text).toContain("Cosa sta chiedendo YuSure a esempio.it");
    expect(text).not.toMatch(/%|fatto|completat/i);
  });
});
