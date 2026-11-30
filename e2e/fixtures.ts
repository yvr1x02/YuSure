// Saved by global-setup.ts; 22 characters like a real report id.
export const FRESH_REPORT_ID = "e2eReportDiUnOraFaAAAA";
export const OLD_REPORT_ID = "e2eReportDiDueGiorniAA";
export const RECENT_OLD_REPORT_ID = "e2eReportV1DiMezzOraAA";
// Still "running": the first waits for PageSpeed (report.spec.ts completes it), the second was interrupted.
export const PENDING_REPORT_ID = "e2eReportInAttesaAAAAA";
export const INTERRUPTED_REPORT_ID = "e2eReportInterrottoAAA";
// Of a page that answered 404: the report says so at the top.
export const ERROR_PAGE_REPORT_ID = "e2eReportPagina404AAAA";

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
export const PAGESPEED_SUMMARY = { performance: 64, accessibility: 88, data: "lab" };
