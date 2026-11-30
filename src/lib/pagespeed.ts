import type { ReasonCode } from "@/lib/checks/catalog";
import { evaluatePageSpeed, pageSpeedUnverified, withRenderedPage, type PageSpeedEvaluation, type PageSpeedResponse } from "@/lib/checks/pagespeed";
import type { ScanReport } from "@/lib/checks/scan";
import { scoresOf } from "@/lib/checks/score";
import { completeScan } from "@/lib/scans";

/*
 * Second phase of a scan (ADR-0003): PageSpeed Insights, after the report is saved.
 * The request goes to Google, never to the scanned site: Google fetches the page itself.
 */

const ENDPOINT = "https://pagespeedonline.googleapis.com/pagespeedonline/v5/runPagespeed";
/** Within maxDuration with the first phase (ADR-0003, SCAN_MAX_DURATION_S). */
export const PAGESPEED_TIMEOUT_MS = 60_000;

export type PageSpeedOutcome = { ok: true; response: PageSpeedResponse } | { ok: false; reason: ReasonCode; detail: string };

type Deps = { apiKey: string | undefined; fetch?: typeof fetch; timeoutMs?: number };

export async function runPageSpeed(page: URL, { apiKey, fetch: fetchImpl = fetch, timeoutMs = PAGESPEED_TIMEOUT_MS }: Deps): Promise<PageSpeedOutcome> {
  if (!apiKey) {
    console.error("[pagespeed] PAGESPEED_API_KEY is not set");
    return { ok: false, reason: "pagespeed_unavailable", detail: "PageSpeed: chiave dell'API non configurata" };
  }
  const query = new URLSearchParams({ url: page.href, strategy: "mobile", locale: "it" });
  query.append("category", "PERFORMANCE");
  query.append("category", "ACCESSIBILITY");

  let response: Response;
  try {
    // The key goes in a header, never in the URL (CLAUDE.md, "Segreti").
    response = await fetchImpl(`${ENDPOINT}?${query}`, {
      headers: { "X-goog-api-key": apiKey },
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      return { ok: false, reason: "pagespeed_timeout", detail: `PageSpeed: nessuna risposta in ${timeoutMs / 1000} s` };
    }
    console.error("[pagespeed] request failed:", error);
    return { ok: false, reason: "pagespeed_unavailable", detail: "PageSpeed: richiesta non riuscita" };
  }

  if (response.status === 429) return { ok: false, reason: "pagespeed_rate_limited", detail: "PageSpeed: 429" };
  // 400: Lighthouse could not load the page (the body names the error, e.g. FAILED_DOCUMENT_REQUEST).
  if (response.status === 400) return { ok: false, reason: "pagespeed_failed", detail: "PageSpeed: 400" };
  if (!response.ok) {
    console.error(`[pagespeed] answered ${response.status}`);
    return { ok: false, reason: "pagespeed_unavailable", detail: `PageSpeed: ${response.status}` };
  }
  try {
    return { ok: true, response: (await response.json()) as PageSpeedResponse };
  } catch (error) {
    if (error instanceof DOMException && error.name === "TimeoutError") {
      return { ok: false, reason: "pagespeed_timeout", detail: `PageSpeed: nessuna risposta in ${timeoutMs / 1000} s` };
    }
    console.error("[pagespeed] unreadable answer:", error);
    return { ok: false, reason: "pagespeed_unavailable", detail: "PageSpeed: risposta non leggibile" };
  }
}

/**
 * Runs in after(): measures the page and completes the saved report. Never throws: a failure is
 * saved as "non verificato", and if even that cannot be saved the report page times out (ADR-0003).
 */
export async function completeWithPageSpeed(id: string, report: ScanReport, deps: Deps = { apiKey: process.env.PAGESPEED_API_KEY }) {
  const started = Date.now();
  try {
    // The version the first phase could read: Google would fail where YuSure failed with https.
    const outcome = await runPageSpeed(new URL(report.readOverHttp ?? report.url), deps);
    const evaluation: PageSpeedEvaluation = outcome.ok ? evaluatePageSpeed(outcome.response) : pageSpeedUnverified(outcome.reason, outcome.detail);
    // The HTML checks Lighthouse repeated on the finished page take its outcome (M7).
    const results = [...withRenderedPage(report.results, evaluation.rendered), ...evaluation.results];
    const status = evaluation.summary.performance === null ? "partial" : "done";
    await completeScan(id, results, evaluation.summary, scoresOf(results, evaluation.summary), status);
    // How long the second phase takes on Vercel, against maxDuration (ADR-0003).
    console.info(`[pagespeed] ${status}${outcome.ok ? "" : ` (${outcome.reason})`} in ${((Date.now() - started) / 1000).toFixed(1)} s`);
  } catch (error) {
    console.error("[pagespeed] could not complete the report:", error);
  }
}
