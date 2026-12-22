import { describe, expect, it } from "vitest";

import type { Outcome } from "./catalog";
import { compareScans, hasChanges, type Comparable } from "./compare";
import type { CheckResult } from "./result";
import { MAX_VISITORS, type Visitor } from "./visitors";

const result = (id: CheckResult["id"], outcome: Outcome): CheckResult => ({ id, outcome, found: [] });
const visitor = (name: string): Visitor => ({ name, category: null, hosts: [name], arrival: 1, bytes: 1 });
const score = (value: number) => ({ value, partial: false });
const scan = (more: Partial<Comparable> = {}, results: CheckResult[] = []): Comparable => ({
  report: { scannedAt: "2026-12-03T10:41:00.000Z", results },
  scores: { security: score(80), performance: score(50), seo: score(70), accessibility: score(90) },
  catalogVersion: 3,
  pagespeed: { performance: 50, accessibility: 90, data: "lab", visitors: [] },
  ...more,
});
const compareOutcomes = (id: CheckResult["id"], before: Outcome, after: Outcome, data: "lab" | "field" = "lab") => {
  const pagespeed = { performance: 50, accessibility: 90, data };
  const { better, worse } = compareScans(scan({ pagespeed }, [result(id, before)]), scan({ pagespeed }, [result(id, after)]))!;
  return { better: better.length, worse: worse.length };
};

describe("compareScans", () => {
  it("finds nothing between two equal scans", () => {
    const comparison = compareScans(scan(), scan())!;
    expect(comparison).toEqual({ since: "2026-12-03T10:41:00.000Z", sections: [], better: [], worse: [], visitors: { arrived: [], left: [] } });
    expect(hasChanges(comparison)).toBe(false);
  });

  it("tells better from worse, the heaviest check first", () => {
    const before = scan({}, [result("https", "problem"), result("nosniff", "warning"), result("hsts", "ok")]);
    const after = scan({}, [result("nosniff", "ok"), result("https", "ok"), result("hsts", "warning")]);
    const comparison = compareScans(before, after)!;
    expect(comparison.better.map(({ id }) => id)).toEqual(["https", "nosniff"]);
    expect(comparison.worse).toEqual([result("hsts", "warning")]);
    expect(hasChanges(comparison)).toBe(true);
  });

  it("says nothing of a check that one of the two could not run, or that did not exist", () => {
    expect(compareOutcomes("https", "unverified", "ok")).toEqual({ better: 0, worse: 0 });
    expect(compareOutcomes("https", "ok", "unverified")).toEqual({ better: 0, worse: 0 });
    expect(compareScans(scan(), scan({}, [result("https", "problem")]))!.worse).toEqual([]);
  });

  it("does not take the chance of a lab run for a change: only real users' times count", () => {
    expect(compareOutcomes("lcp", "problem", "ok", "lab")).toEqual({ better: 0, worse: 0 });
    expect(compareOutcomes("lcp", "problem", "ok", "field")).toEqual({ better: 1, worse: 0 });
    const lab = scan({}, [result("lcp", "problem")]);
    const field = scan({ pagespeed: { performance: 50, accessibility: 90, data: "field" } }, [result("lcp", "ok")]);
    expect(compareScans(lab, field)!.better).toEqual([]);
    expect(compareOutcomes("opportunity", "warning", "ok")).toEqual({ better: 0, worse: 0 });
  });

  it("shows a score that moved; performance from 10 points, the total from 3", () => {
    const after = (scores: Partial<Comparable["scores"]>) => compareScans(scan(), scan({ scores: { ...scan().scores, ...scores } }))!;
    expect(after({ performance: score(59) })).toMatchObject({ sections: [] });
    expect(after({ performance: score(59) }).total).toBeUndefined();
    expect(after({ performance: score(62) })).toMatchObject({ sections: [{ section: "performance", before: 50, after: 62 }], total: { before: 72, after: 75 } });
    expect(after({ seo: score(69) })).toMatchObject({ sections: [{ section: "seo", before: 70, after: 69 }] });
  });

  it("never compares partial scores, nor those of another catalog", () => {
    const partial = compareScans(scan(), scan({ scores: { ...scan().scores, security: { value: 20, partial: true } } }))!;
    expect(partial.sections).toEqual([]);
    expect(partial.total).toBeUndefined();
    const older = compareScans(scan({ catalogVersion: 2 }), scan({ scores: { ...scan().scores, security: score(10) } }))!;
    expect(older.sections).toEqual([]);
  });

  it("says who is new and who left, and nothing when it cannot know", () => {
    const with_ = (visitors?: Visitor[]) => scan({ pagespeed: { performance: 50, accessibility: 90, data: "lab", ...(visitors && { visitors }) } });
    expect(compareScans(with_([visitor("a"), visitor("b")]), with_([visitor("b"), visitor("c")]))!.visitors).toEqual({ arrived: ["c"], left: [visitor("a")] });
    expect(compareScans(with_([visitor("a")]), with_([]))!.visitors).toEqual({ arrived: [], left: [visitor("a")] });
    expect(compareScans(with_(), with_([visitor("a")]))!.visitors).toBeUndefined();
    const cut = Array.from({ length: MAX_VISITORS }, (_, i) => visitor(`s${i}`));
    expect(compareScans(with_(cut), with_([visitor("a")]))!.visitors).toBeUndefined();
  });

  it("does not compare an error page, or the http version with the https one", () => {
    const error = scan({ report: { ...scan().report, errorStatus: 404 } });
    const http = scan({ report: { ...scan().report, readOverHttp: "http://esempio.it/" } });
    expect(compareScans(error, scan())).toBeUndefined();
    expect(compareScans(scan(), error)).toBeUndefined();
    expect(compareScans(http, scan())).toBeUndefined();
    expect(compareScans(http, http)).toBeDefined();
  });
});
