import pg from "pg";

import {
  AFTER_REPORT_ID,
  BEFORE_REPORT_ID,
  ERROR_PAGE_REPORT_ID,
  FRESH_REPORT_ID,
  INTERRUPTED_REPORT_ID,
  OLD_REPORT_ID,
  OUTLINE,
  PAGESPEED_RESULTS,
  PAGESPEED_SUMMARY,
  PENDING_REPORT_ID,
  RECENT_OLD_REPORT_ID,
} from "./fixtures";

// A clean database with saved reports: the e2e tests never scan a real site nor call PageSpeed.
export default async function globalSetup() {
  const url = process.env.TEST_DATABASE_URL;
  if (!url) throw new Error("TEST_DATABASE_URL is not set: start the test Postgres (README) before the e2e tests.");
  // Dynamic import: Playwright compiles this file to CommonJS, where a static import of an .mjs fails.
  const { resetTestDatabase } = await import("../scripts/reset-test-db.mjs");
  await resetTestDatabase(url);

  const security = [
    { id: "https", outcome: "ok", found: ["https://esempio.it/menu (200)"] },
    { id: "httpRedirect", outcome: "problem", found: ["http://esempio.it/menu → 200"] },
    { id: "certificateValid", outcome: "unverified", reason: "timeout", found: ["timeout: test"] },
  ];
  const ownAccessibility = { id: "imageAlt", outcome: "problem", found: ["3 su 4", '<img src="/foto.jpg">'] };
  // The first phase of a scan of catalog v3: PageSpeed's part still missing.
  const firstPhase = {
    checks: { catalogVersion: 3, outline: OUTLINE, results: [...security, ownAccessibility] },
    scores: { security: { unverified: 1, checks: 3 }, accessibility: { value: 0, partial: false } },
  };
  // The fresh report is complete (catalog v3), with every section; the old ones of v1, security only.
  const fresh = {
    checks: {
      // Must be CATALOG_VERSION: otherwise the cache skips it and the Home test scans a real site.
      catalogVersion: 3,
      results: [
        ...security,
        { id: "noindex", outcome: "ok", found: ["Nessun noindex"] },
        { id: "title", outcome: "warning", variant: "short", values: { length: "5" }, found: ['<title>: "Mario" (5 caratteri)'] },
        { id: "h1", outcome: "unverified", reason: "client_rendered", found: ["Testo visibile nell'HTML: 0 caratteri"] },
        ownAccessibility,
        ...PAGESPEED_RESULTS,
      ],
      pagespeed: PAGESPEED_SUMMARY,
    },
    scores: {
      security: { unverified: 1, checks: 3 },
      performance: { value: 64, partial: false },
      seo: { value: 76, partial: true },
      // Mean of Lighthouse (88) and the HTML checks (0).
      accessibility: { value: 44, partial: false },
    },
  };
  // The same page before: no https, a better title, and another guest in the place of iubenda.
  const before = {
    checks: {
      ...fresh.checks,
      results: fresh.checks.results.map((result) =>
        result.id === "https" ? { ...result, outcome: "problem" } : result.id === "title" ? { id: "title", outcome: "ok", found: [] } : result,
      ),
      pagespeed: {
        ...PAGESPEED_SUMMARY,
        visitors: PAGESPEED_SUMMARY.visitors.map((visitor) => (visitor.name === "iubenda" ? { ...visitor, name: "Hotjar", category: "analytics", hosts: ["static.hotjar.com"] } : visitor)),
      },
    },
    scores: { ...fresh.scores, performance: { value: 40, partial: false } },
  };
  const old = { checks: { catalogVersion: 1, results: security }, scores: { security: { unverified: 1, checks: 3 } } };
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    for (const [id, path, age, status, { checks, scores }] of [
      [FRESH_REPORT_ID, "menu", "1 hour", "done", fresh],
      [OLD_REPORT_ID, "menu", "2 days", "done", old],
      // Newer than the fresh one, but the cache must skip it: older catalog.
      [RECENT_OLD_REPORT_ID, "menu", "30 minutes", "done", old],
      // Other pages: the Home's cache test must keep finding the fresh report of /menu.
      [PENDING_REPORT_ID, "attesa", "0 seconds", "running", firstPhase],
      [INTERRUPTED_REPORT_ID, "interrotto", "10 minutes", "running", firstPhase],
      [BEFORE_REPORT_ID, "confronto", "9 days", "done", before],
      [AFTER_REPORT_ID, "confronto", "2 days", "done", fresh],
      [ERROR_PAGE_REPORT_ID, "non-esiste", "1 hour", "done", { ...fresh, checks: { ...fresh.checks, errorStatus: 404 } }],
    ] as const) {
      await client.query(
        `insert into scans (id, cache_key, domain, url, created_at, status, checks, scores)
         values ($1, 'esempio.it/' || $2, 'esempio.it', 'https://esempio.it/' || $2, now() - $3::interval, $4, $5, $6)`,
        [id, path, age, status, checks, scores],
      );
    }
  } finally {
    await client.end();
  }
}
