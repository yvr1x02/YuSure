import { describe, expect, it } from "vitest";

import { CATALOG_VERSION } from "@/lib/checks/catalog";
import { scoresOf } from "@/lib/checks/score";
import type { SavedScan } from "@/lib/scans";

import { reportView } from "./report-view";

const scannedAt = Date.parse("2026-11-30T10:00:00.000Z");
const results = [{ id: "imageAlt", outcome: "ok", found: [] }] satisfies SavedScan["report"]["results"];
const saved = (overrides: Partial<SavedScan> = {}): SavedScan => ({
  id: "idDiProva",
  report: { url: "https://esempio.it/", scannedAt: new Date(scannedAt).toISOString(), results },
  scores: scoresOf(results),
  catalogVersion: CATALOG_VERSION,
  status: "done",
  ...overrides,
});
const seconds = (s: number) => scannedAt + s * 1000;

describe("reportView", () => {
  it("waits for PageSpeed until the longest a scan can last", () => {
    const view = reportView(saved({ status: "running" }), seconds(30));
    expect(view.pendingUntil?.toISOString()).toBe("2026-11-30T10:02:00.000Z");
    expect(view.saved.report.results).toEqual(results);
  });

  it("shows a report still running after that as interrupted, without a waiting period for a new scan", () => {
    const view = reportView(saved({ status: "running" }), seconds(120));
    expect(view.pendingUntil).toBeUndefined();
    expect(view.rescanFrom).toBeUndefined();
    expect(view.saved.status).toBe("partial");
    const added = view.saved.report.results.slice(1);
    expect(added.every((r) => r.outcome === "unverified" && r.reason === "pagespeed_interrupted")).toBe(true);
    expect(view.saved.scores.performance).toEqual({ unverified: 3, checks: 3 });
    // Lighthouse missing: the HTML score alone, partial.
    expect(view.saved.scores.accessibility).toEqual({ value: 100, partial: true });
  });

  it("says when a complete report can be scanned again", () => {
    expect(reportView(saved(), seconds(60)).rescanFrom?.toISOString()).toBe("2026-12-01T10:00:00.000Z");
    expect(reportView(saved(), seconds(24 * 3600)).rescanFrom).toBeUndefined();
  });

  it("lets a report of an older catalog, or a partial one, be scanned again right away", () => {
    expect(reportView(saved({ catalogVersion: CATALOG_VERSION - 1 }), seconds(60)).rescanFrom).toBeUndefined();
    expect(reportView(saved({ status: "partial" }), seconds(60)).rescanFrom).toBeUndefined();
  });
});
