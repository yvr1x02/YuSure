import type { Page } from "@playwright/test";

// Saved by global-setup.ts; 22 characters like a real report id.
export const FRESH_REPORT_ID = "e2eReportDiUnOraFaAAAA";
export const OLD_REPORT_ID = "e2eReportDiDueGiorniAA";
export const RECENT_OLD_REPORT_ID = "e2eReportV1DiMezzOraAA";
// Still "running": the first waits for PageSpeed (report.spec.ts completes it), the second was interrupted.
export const PENDING_REPORT_ID = "e2eReportInAttesaAAAAA";
export const INTERRUPTED_REPORT_ID = "e2eReportInterrottoAAA";
// Of a page that answered 404: the report says so at the top.
export const ERROR_PAGE_REPORT_ID = "e2eReportPagina404AAAA";

// Two scans of the same page, days apart: the second is compared with the first (M10).
export const BEFORE_REPORT_ID = "e2eReportPrimaVoltaAAA";
export const AFTER_REPORT_ID = "e2eReportSecondaVoltaA";

/** PageSpeed's part of a report, as completeWithPageSpeed saves it (catalog v3). */
export const PAGESPEED_RESULTS = [
  { id: "lcp", outcome: "ok", values: { value: "1,8 s" }, found: ["Test di Google su un telefono simulato: 1,8 s"] },
  { id: "cls", outcome: "warning", values: { value: "0,14" }, found: ["Test di Google su un telefono simulato: 0,14"] },
  { id: "inp", outcome: "unverified", reason: "no_field_data", found: ["Chrome UX Report: nessun dato"] },
  { id: "tbt", outcome: "ok", values: { value: "90 ms" }, found: ["Test di Google su un telefono simulato: 90 ms"] },
  {
    id: "opportunity",
    outcome: "warning",
    variant: "cache-insight",
    values: { title: "Utilizza durate della memorizzazione nella cache efficienti", audit: "cache-insight" },
    found: ["Tempo risparmiato stimato: fino a 0,9 s"],
  },
  { id: "contrast", outcome: "warning", found: ["Elementi con contrasto insufficiente: 2"] },
  { id: "lighthouseAccessibility", outcome: "ok", found: ["Lighthouse: nessun altro controllo di accessibilità fallito"] },
];
// A 1×1 JPEG: Lighthouse's frames are JPEGs in data URIs (pagespeed.ts).
const PIXEL = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";
export const PAGESPEED_SUMMARY = {
  performance: 64,
  accessibility: 88,
  data: "lab",
  frames: [500, 1000, 1500].map((timing) => ({ timing, data: PIXEL })),
  // "Chi entra" (M9): a long unknown name too, for the 320 px screen.
  visitors: [
    { name: "Google Fonts", category: "cdn", hosts: ["fonts.googleapis.com", "fonts.gstatic.com"], arrival: 214, bytes: 86200 },
    { name: "iubenda", category: "utility", hosts: ["cdn.iubenda.com"], arrival: 778, bytes: 64100 },
    { name: "un-servizio-dal-nome-molto-lungo-che-non-va-a-capo.example", category: null, hosts: ["cdn.un-servizio-dal-nome-molto-lungo-che-non-va-a-capo.example"], arrival: 12400, bytes: 1734000 },
  ],
};

/** The shape of the page as the first phase saves it (outline.ts). */
export const OUTLINE = {
  url: "https://esempio.it/menu",
  status: 200,
  htmlBytes: 18432,
  headers: { contentType: "text/html; charset=utf-8", contentEncoding: "br", server: "nginx" },
  clientRendered: false,
  lang: "it",
  title: "Trattoria da Mario – Menu",
  headings: [
    { level: 1, text: "Il menu di Mario" },
    { level: 2, text: "Antipasti" },
    { level: 2, text: "Primi" },
  ],
  counts: { images: 6, links: 24, buttons: 2, fields: 3, scripts: 5, stylesheets: 2 },
};

/**
 * Waits for the one-off animations (reveals, score bars) to end, so axe measures the colours a
 * reader sees and not a frame half faded in. Endless ones (slow pulses) keep running.
 * First the page must be all there: reports stream in, and with nothing yet on the page there
 * would be no animation to wait for (the flaky run of the M7 PR).
 */
export async function settle(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(async () => {
    const finite = () =>
      // Paused ones are left alone: the pause button stops them on purpose (WCAG 2.2.2).
      document.getAnimations().filter((a) => a.playState === "running" && a.effect?.getComputedTiming().iterations !== Infinity);
    // Twice: an animation can start only once the one before has revealed its element.
    for (let round = 0; round < 2; round++) {
      await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
      await Promise.all(finite().map((a) => a.finished.catch(() => null)));
    }
  });
}
