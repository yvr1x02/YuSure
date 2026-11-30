import { CATALOG_VERSION } from "@/lib/checks/catalog";
import { pageSpeedUnverified } from "@/lib/checks/pagespeed";
import { scoresOf } from "@/lib/checks/score";
import { SCAN_MAX_DURATION_S, type SavedScan } from "@/lib/scans";

const CACHE_HOURS = 24;

export type ReportView = {
  saved: SavedScan;
  /** While PageSpeed may still answer: the page refreshes itself until then (ADR-0003). */
  pendingUntil?: Date;
  /** When "Rifai la scansione" opens, if the 24-hour cache still holds the report. */
  rescanFrom?: Date;
};

/** How a saved report is shown at `now`: still waiting for PageSpeed, interrupted, or complete. */
export function reportView(saved: SavedScan, now: number): ReportView {
  const scannedAt = new Date(saved.report.scannedAt).getTime();
  const endOfScan = scannedAt + SCAN_MAX_DURATION_S * 1000;

  if (saved.status === "running" && now >= endOfScan) {
    // The function was stopped before saving PageSpeed's answer: shown as such, never saved, and
    // the cache skips it, so it can be scanned again right away.
    const { results, summary } = pageSpeedUnverified("pagespeed_interrupted", `PageSpeed: nessun risultato entro ${SCAN_MAX_DURATION_S} s`);
    const all = [...saved.report.results, ...results];
    return { saved: { ...saved, report: { ...saved.report, results: all }, pagespeed: summary, scores: scoresOf(all, summary), status: "partial" } };
  }

  const pendingUntil = saved.status === "running" ? new Date(endOfScan) : undefined;
  // The cache never reuses a report of an older catalog, nor a partial one: it can be scanned again right away.
  if (saved.catalogVersion !== CATALOG_VERSION || saved.status === "partial") return { saved, pendingUntil };
  const from = scannedAt + CACHE_HOURS * 3_600_000;
  return { saved, pendingUntil, rescanFrom: now < from ? new Date(from) : undefined };
}
