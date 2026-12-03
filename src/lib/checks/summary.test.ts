import { describe, expect, it } from "vitest";

import { CHECKS, type CheckDefinition, type CheckId, type Outcome, type Section } from "./catalog";
import type { CheckResult } from "./result";
import { actionOf, MAX_PRIORITIES, summarize } from "./summary";

const ALL: Section[] = ["security", "performance", "seo", "accessibility"];
const r = (id: CheckId, outcome: Outcome, variant?: string): CheckResult => ({ id, outcome, variant, found: [] });

describe("report summary", () => {
  it("has an action for every way a check can fail", () => {
    for (const [id, check] of Object.entries(CHECKS) as [CheckId, CheckDefinition][]) {
      for (const outcome of ["warning", "problem"] as const) {
        if (check.texts[outcome]) expect(() => actionOf(r(id, outcome)), `${id}.${outcome}`).not.toThrow();
      }
      for (const variant of Object.keys(check.variants ?? {})) {
        expect(() => actionOf(r(id, check.severity, variant)), `${id}.${variant}`).not.toThrow();
      }
    }
  });

  it("puts problems first, by weight and section, and shows at most three", () => {
    const results = [
      r("metaDescription", "warning", "missing"),
      r("https", "problem"),
      r("viewport", "problem"),
      r("lang", "warning"),
      r("formLabels", "problem"),
    ];
    const { priorities, rest } = summarize(results, ALL, false);
    expect(priorities).toHaveLength(MAX_PRIORITIES);
    // formLabels: 35 × 15 (accessibility) outweighs viewport: 18 × 25 (SEO).
    expect(priorities.map((p) => p.result.id)).toEqual(["https", "formLabels", "viewport"]);
    expect(rest).toContain("2 altre cose da sistemare");
  });

  it("counts checks fixed in the same place once", () => {
    const { priorities } = summarize([r("httpRedirect", "problem"), r("hsts", "warning"), r("clickjacking", "warning")], ALL, false);
    expect(priorities.map((p) => p.result.id)).toEqual(["httpRedirect", "clickjacking"]);
  });

  it("never makes a priority of a recommended or unverified check, but counts them", () => {
    const { priorities, rest, sentence } = summarize(
      [r("https", "ok"), r("referrerPolicy", "warning"), r("canonical", "warning"), r("hsts", "unverified")],
      ["security", "seo"],
      false,
    );
    expect(priorities).toEqual([]);
    expect(rest).toBe("Poi: 2 cose consigliate e 1 controllo non verificato, nelle sezioni qui sotto.");
    expect(sentence).toBe("La sicurezza e la visibilità su Google vanno bene.");
  });

  it("says which areas are fine and which are not", () => {
    const { sentence } = summarize([r("https", "problem"), r("title", "ok"), r("imageAlt", "ok"), r("lcp", "ok")], ALL, false);
    expect(sentence).toBe("La velocità, la visibilità su Google e l'accessibilità vanno bene; la sicurezza ha qualcosa da sistemare.");
  });

  it("never calls a section fine when its score is under 90, even with only recommended items", () => {
    // Real users' times are fine, Lighthouse's lab score is 57: only "Consigliato" opportunities are left.
    const { sentence, priorities } = summarize(
      [r("lcp", "ok"), r("opportunity", "warning"), r("https", "ok")],
      ["security", "performance"],
      false,
      { security: 100, performance: 57 },
    );
    expect(sentence).toBe("La sicurezza va bene; la velocità ha qualcosa da sistemare.");
    expect(priorities).toEqual([]);
  });

  it("never calls a section without a score fine, even when the few checks that ran are ok", () => {
    // allbirds.com, 2026-12-03: page over 2 MB, 2 SEO checks of 11 ran (robots.txt, sitemap), both ok.
    const { sentence } = summarize(
      [r("https", "ok"), r("robotsTxt", "ok"), r("sitemap", "ok"), r("title", "unverified")],
      ["security", "seo"],
      false,
      { security: 100, seo: null },
    );
    expect(sentence).toBe("La sicurezza va bene.");
  });

  it("leaves performance out while PageSpeed is running, and says so", () => {
    const summary = summarize([r("https", "ok"), r("lcp", "problem")], ALL, true);
    expect(summary.pending).toBe(true);
    expect(summary.priorities).toEqual([]);
    expect(summary.sentence).toBe("La sicurezza va bene.");
  });
});
