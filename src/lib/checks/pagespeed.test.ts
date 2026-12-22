import { describe, expect, it } from "vitest";

import { evaluatePageSpeed, pageSpeedUnverified, RENDERED_AUDITS, withRenderedPage, type PageSpeedResponse } from "./pagespeed";
import type { CheckResult } from "./result";
import labOnly from "./pagespeed-fixtures/anime-tracker-lab.json";
import pageField from "./pagespeed-fixtures/w3-org-field.json";
import originField from "./pagespeed-fixtures/wai-demo-origin-field.json";
import osteria from "./pagespeed-fixtures/visitors-osteria.json";
import { scoresOf } from "./score";

// Fixtures: real responses of 2026-11-30 (mobile, Lighthouse 13.6.0), trimmed to the fields YuSure reads.
const byId = (response: PageSpeedResponse) => {
  const { results, summary } = evaluatePageSpeed(response);
  return { results, summary, get: (id: string) => results.filter((r) => r.id === id) };
};

const minimal = (overrides: { metrics?: Record<string, { percentile: number }>; audits?: Record<string, object> } = {}) =>
  ({
    loadingExperience: { metrics: overrides.metrics ?? {} },
    lighthouseResult: {
      categories: { performance: { score: 0.5, auditRefs: [] }, accessibility: { score: 0.9, auditRefs: [] } },
      audits: {
        "largest-contentful-paint": { numericValue: 2500 },
        "cumulative-layout-shift": { numericValue: 0.1 },
        "total-blocking-time": { numericValue: 200 },
        "color-contrast": { score: 1, scoreDisplayMode: "binary" },
        ...overrides.audits,
      },
    },
  }) satisfies PageSpeedResponse;

describe("evaluatePageSpeed", () => {
  it("uses real users' times of the page when CrUX has LCP, CLS and INP", () => {
    const { summary, get } = byId(pageField);
    expect(summary).toEqual({ performance: 100, accessibility: 100, data: "field" });
    expect(get("lcp")).toMatchObject([{ outcome: "ok", values: { value: "1,3 s" } }]);
    expect(get("cls")).toMatchObject([{ outcome: "ok", values: { value: "0,00" } }]);
    expect(get("inp")).toMatchObject([{ outcome: "ok", values: { value: "101 ms" } }]);
    expect(get("lcp")[0].found[0]).toContain("Dati di utenti reali");
    // TBT only stands in for INP without real users' data.
    expect(get("tbt")).toEqual([]);
  });

  it("says when real users' times are of the whole site", () => {
    const { summary, get } = byId(originField);
    expect(summary.data).toBe("origin");
    expect(get("lcp")[0].found[0]).toContain("di tutto il sito, non di questa pagina");
  });

  it("without CrUX: LCP and CLS from the lab, INP not verified and TBT in its place", () => {
    const { summary, get } = byId(labOnly);
    expect(summary).toEqual({ performance: 91, accessibility: 100, data: "lab" });
    expect(get("lcp")).toMatchObject([{ outcome: "warning", values: { value: "3,2 s" } }]);
    expect(get("cls")).toMatchObject([{ outcome: "ok" }]);
    expect(get("inp")).toMatchObject([{ outcome: "unverified", reason: "no_field_data" }]);
    expect(get("tbt")).toMatchObject([{ outcome: "ok", values: { value: "5 ms" } }]);
  });

  it("adds who came in to the summary, without touching results and scores (M9)", () => {
    const { entities, audits } = osteria.lighthouseResult;
    const base: PageSpeedResponse = labOnly;
    const without = evaluatePageSpeed(base);
    const withVisitors = evaluatePageSpeed({
      ...base,
      lighthouseResult: { ...base.lighthouseResult, entities, audits: { ...base.lighthouseResult?.audits, ...(audits as object) } },
    });
    expect(without.summary.visitors).toBeUndefined();
    expect(withVisitors.summary.visitors).toHaveLength(5);
    expect(withVisitors.results).toEqual(without.results);
    expect(scoresOf(withVisitors.results, withVisitors.summary)).toEqual(scoresOf(without.results, without.summary));
  });

  it("does not mix field and lab times when CrUX lacks one of the three", () => {
    const { summary, get } = byId(
      minimal({ metrics: { LARGEST_CONTENTFUL_PAINT_MS: { percentile: 1000 }, CUMULATIVE_LAYOUT_SHIFT_SCORE: { percentile: 0 } } }),
    );
    expect(summary.data).toBe("lab");
    expect(get("inp")).toMatchObject([{ outcome: "unverified" }]);
  });

  it("grades on web.dev's thresholds, edges included", () => {
    const field = (lcp: number, cls: number, inp: number) =>
      byId(
        minimal({
          metrics: {
            LARGEST_CONTENTFUL_PAINT_MS: { percentile: lcp },
            CUMULATIVE_LAYOUT_SHIFT_SCORE: { percentile: cls },
            INTERACTION_TO_NEXT_PAINT: { percentile: inp },
          },
        }),
      );
    const outcomes = (r: ReturnType<typeof field>) => ["lcp", "cls", "inp"].map((id) => r.get(id)[0].outcome);
    expect(outcomes(field(2500, 10, 200))).toEqual(["ok", "ok", "ok"]);
    expect(outcomes(field(2501, 11, 201))).toEqual(["warning", "warning", "warning"]);
    expect(outcomes(field(4000, 25, 500))).toEqual(["warning", "warning", "warning"]);
    expect(outcomes(field(4001, 26, 501))).toEqual(["problem", "problem", "problem"]);
    expect(field(4001, 26, 501).get("cls")[0].values).toEqual({ value: "0,26" });
  });

  it("grades TBT on Lighthouse's thresholds", () => {
    const tbt = (ms: number) => byId(minimal({ audits: { "total-blocking-time": { numericValue: ms } } })).get("tbt")[0].outcome;
    expect([tbt(200), tbt(201), tbt(600), tbt(601)]).toEqual(["ok", "warning", "warning", "problem"]);
  });

  it("lists the 3 opportunities that save the most time, with the catalog's text when there is one", () => {
    const opportunities = byId(pageField).get("opportunity");
    expect(opportunities.map((o) => o.values?.audit)).toEqual(["cache-insight", "render-blocking-insight", "unminified-css"]);
    expect(opportunities.map((o) => o.variant)).toEqual(["cache-insight", "render-blocking-insight", undefined]);
    // Not in the catalog: Lighthouse's own Italian title.
    expect(opportunities[2].values?.title).toBe("Minimizza CSS");
    expect(opportunities[0].found).toContain("Tempo risparmiato stimato: fino a 0,9 s");
    expect(opportunities.every((o) => o.outcome === "warning")).toBe(true);
  });

  it("leaves out opportunities that save no time", () => {
    const ids = byId(labOnly).get("opportunity").map((o) => o.values?.audit);
    expect(ids).toEqual(["legacy-javascript-insight", "render-blocking-insight", "unused-javascript"]);
    expect(ids).not.toContain("image-delivery-insight");
  });

  it("reads contrast on its own and the other failed accessibility audits together", () => {
    const { summary, get } = byId(originField);
    expect(summary.accessibility).toBe(50);
    expect(get("contrast")).toMatchObject([{ outcome: "warning" }]);
    expect(get("contrast")[0].found[0]).toBe("Elementi con contrasto insufficiente: 2");
    const others = get("lighthouseAccessibility")[0];
    expect(others.outcome).toBe("problem");
    // image-alt, label, button-name and link-name correct YuSure's own checks instead (M7).
    expect(others.found).toHaveLength(3);
    expect(others.found.join()).not.toContain("color-contrast");
    expect(others.found.join()).not.toContain("(image-alt");
    expect(evaluatePageSpeed(originField as PageSpeedResponse).rendered?.["image-alt"]?.failing).toBe(33);
  });

  it("passes contrast and the other audits when nothing fails", () => {
    const { get } = byId(pageField);
    expect(get("contrast")).toMatchObject([{ outcome: "ok" }]);
    expect(get("lighthouseAccessibility")).toMatchObject([{ outcome: "ok" }]);
  });

  it("never turns a missing part of the answer into ok", () => {
    const { results, summary } = evaluatePageSpeed({ lighthouseResult: { categories: {}, audits: {} } });
    expect(summary).toEqual({ performance: null, accessibility: null, data: "lab" });
    for (const id of ["lcp", "cls", "tbt", "contrast", "lighthouseAccessibility"]) {
      expect(results.find((r) => r.id === id)?.outcome).toBe("unverified");
    }
    expect(results.some((r) => r.outcome === "ok")).toBe(false);
  });

  it("keeps Lighthouse's frames only when they are small base64 JPEGs, at most 8", () => {
    const jpeg = (n: number) => `data:image/jpeg;base64,${"A".repeat(n)}`;
    const items = [
      { timing: 500, data: jpeg(100) },
      { timing: 1000, data: "data:image/svg+xml;base64,PHN2Zz4=" },
      { timing: 1500, data: 'data:image/jpeg;base64,AAAA" onerror="x' },
      { timing: 2000, data: jpeg(70_000) },
      { timing: "2500", data: jpeg(100) },
      ...Array.from({ length: 10 }, (_, i) => ({ timing: 3000 + i * 500, data: jpeg(100) })),
    ];
    const { summary } = evaluatePageSpeed(minimal({ audits: { "screenshot-thumbnails": { details: { items } } } }));
    expect(summary.frames).toHaveLength(8);
    expect(summary.frames?.[0]).toEqual({ timing: 500, data: jpeg(100) });
    expect(summary.frames?.map((f) => f.timing)).not.toContain(1000);
    expect(summary.frames?.map((f) => f.timing)).not.toContain(1500);
    expect(summary.frames?.map((f) => f.timing)).not.toContain(2000);
  });

  it("leaves frames out when Lighthouse gave none", () => {
    expect(evaluatePageSpeed(minimal()).summary).not.toHaveProperty("frames");
  });

  it("treats a Lighthouse runtime error as a failed measurement", () => {
    const { results, summary } = evaluatePageSpeed({ lighthouseResult: { runtimeError: { code: "FAILED_DOCUMENT_REQUEST" } } });
    expect(summary).toEqual({ performance: null, accessibility: null });
    expect(results.every((r) => r.outcome === "unverified" && r.reason === "pagespeed_failed")).toBe(true);
    expect(results[0].found).toEqual(["Lighthouse: FAILED_DOCUMENT_REQUEST"]);
  });
});

describe("pageSpeedUnverified", () => {
  it("marks every check that depends on PageSpeed with the reason", () => {
    const { results, summary } = pageSpeedUnverified("pagespeed_rate_limited", "PageSpeed: 429");
    expect(results.map((r) => r.id)).toEqual(["lcp", "cls", "inp", "contrast", "lighthouseAccessibility"]);
    expect(results.every((r) => r.reason === "pagespeed_rate_limited")).toBe(true);
    expect(summary).toEqual({ performance: null, accessibility: null });
  });
});

describe("times shown", () => {
  it("say «più di» just over a threshold, so 2,504 s never reads as a 2,5 s graded attenzione", () => {
    const fixture = structuredClone(labOnly) as PageSpeedResponse;
    const audit = fixture.lighthouseResult!.audits!["largest-contentful-paint"]!;
    audit.numericValue = 2504;
    const lcp = evaluatePageSpeed(fixture).results.find((r) => r.id === "lcp")!;
    expect(lcp.outcome).toBe("warning");
    expect(lcp.values?.value).toBe("più di 2,5 s");
    audit.numericValue = 2600;
    expect(evaluatePageSpeed(fixture).results.find((r) => r.id === "lcp")!.values?.value).toBe("2,6 s");
  });
});

describe("withRenderedPage (M7)", () => {
  const html = (id: CheckResult["id"], outcome: CheckResult["outcome"], found = ["3 su 42"]): CheckResult => ({ id, outcome, found });

  it("takes Lighthouse's outcome when it checked the same thing on the finished page", () => {
    // A carousel's arrows get their aria-label from JavaScript: missing in the HTML, there for visitors.
    const [names] = withRenderedPage([html("accessibleNames", "problem", ["8 su 301"])], {
      "button-name": { failing: 0, snippets: [] },
      "link-name": { failing: 0, snippets: [] },
    });
    expect(names.outcome).toBe("ok");
    expect(names.found[0]).toBe("Lighthouse, sulla pagina finita (button-name, link-name): superato");
    expect(names.found).toContain("HTML letto da YuSure: 8 su 301");
  });

  it("reports what Lighthouse finds failing even when the HTML looked fine", () => {
    const [images] = withRenderedPage([html("imageAlt", "ok", ["0 su 10"])], { "image-alt": { failing: 4, snippets: ["<img src=a.jpg>"] } });
    expect(images.outcome).toBe("problem");
    expect(images.found).toContain("<img src=a.jpg>");
  });

  it("keeps a form field without a label a problem even alone", () => {
    const [labels] = withRenderedPage([html("formLabels", "ok")], { label: { failing: 1, snippets: [] }, "select-name": { failing: 0, snippets: [] } });
    expect(labels.outcome).toBe("problem");
  });

  it("checks a page built in the browser, which the HTML checks could not read", () => {
    const [images] = withRenderedPage([{ id: "imageAlt", outcome: "unverified", reason: "client_rendered", found: [] } as CheckResult], {
      "image-alt": { failing: 0, snippets: [] },
    });
    expect(images.outcome).toBe("ok");
  });

  it("leaves a check as YuSure read it when Lighthouse did not run all its audits, and other checks alone", () => {
    const results = [html("formLabels", "problem"), html("title", "ok")];
    expect(withRenderedPage(results, { label: { failing: 0, snippets: [] } })).toEqual(results);
    expect(withRenderedPage(results, undefined)).toEqual(results);
  });

  it("does not count the repeated audits again among the other accessibility points", () => {
    const fixture = structuredClone(labOnly) as PageSpeedResponse;
    const audits = fixture.lighthouseResult!.audits!;
    for (const id of Object.values(RENDERED_AUDITS).flat()) audits[id] = { score: 0, scoreDisplayMode: "binary", details: { items: [{}] } };
    const others = evaluatePageSpeed(fixture).results.find((r) => r.id === "lighthouseAccessibility")!;
    for (const id of Object.values(RENDERED_AUDITS).flat()) expect(others.found.join(" ")).not.toContain(`(${id}`);
  });
});
