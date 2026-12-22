import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import HowItWorks from "./page";

const text = renderToStaticMarkup(createElement(HowItWorks)).replace(/<[^>]+>/g, "").replace(/\s+/g, " ");

describe("Come funziona", () => {
  it("lists the four sections, with nothing left coming since M5", () => {
    for (const item of ["Sicurezza:", "Velocità:", "Visibilità su Google:", "Accessibilità:"]) expect(text).toContain(item);
    expect(text).toContain("il contrasto dei colori, controllato con Lighthouse di Google.");
    expect(text).not.toContain("in arrivo");
  });

  it("explains Chi entra and what of it is saved (M9)", () => {
    expect(text).toContain("Chi entra elenca i servizi di altre aziende");
    expect(text).toContain("mai gli indirizzi completi");
  });

  it("no longer says scans are coming", () => {
    expect(text).not.toContain("in costruzione");
  });
});
