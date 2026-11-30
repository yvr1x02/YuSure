import { CHECKS, RECOMMENDED_MAX_WEIGHT, SCORE_CAPS, type CheckDefinition, type Outcome, type Section } from "./catalog";
import type { PageSpeedSummary } from "./pagespeed";
import type { CheckResult } from "./result";

/*
 * SPEC, "Punteggio". A problem loses the check's whole weight, a warning half of it.
 * Unverified checks leave the count: the score is on the others, and says it is partial.
 */

/** capped: a result keeps the score at SCORE_CAPS' maximum, whatever the rest (noindex, robots.txt blocking all). */
export type Score = { value: number; partial: boolean; capped?: true };
/** No score: the checks that ran weigh less than half of the section (decided in M3). */
export type Unscored = { unverified: number; checks: number };
export type Verdict = "good" | "improve" | "critical";

const LOST_SHARE: Record<Exclude<Outcome, "unverified">, number> = { ok: 0, warning: 0.5, problem: 1 };

export const SECTION_WEIGHTS: Record<Section, number> = { security: 35, performance: 25, seo: 25, accessibility: 15 };

/** The weight a result loses points on: its variant's, when the variant has one (h1 with several headings). */
export function lossWeight({ id, variant }: CheckResult): number {
  const check: CheckDefinition = CHECKS[id];
  return (variant && check.variants?.[variant]?.weight) || check.weight;
}

/** A low-weight warning: shown as "Consigliato" next to "Attenzione", the same way in every section. */
export function isRecommended(result: CheckResult): boolean {
  return result.outcome === "warning" && lossWeight(result) <= RECOMMENDED_MAX_WEIGHT;
}

const fromLighthouse = (result: CheckResult): boolean => (CHECKS[result.id] as CheckDefinition).lighthouse === true;

/**
 * 0–100 for one section from its own checks, or no score when the checks that ran weigh less than half of it.
 * Checks read from Lighthouse are left out: Lighthouse's score counts them already.
 */
export function sectionScore(results: CheckResult[], section: Section): Score | Unscored {
  const inSection = results.filter((r) => CHECKS[r.id].section === section && !fromLighthouse(r));
  let total = 0;
  let possible = 0;
  let lost = 0;
  for (const result of inSection) {
    const { id, outcome } = result;
    total += CHECKS[id].weight;
    if (outcome === "unverified") continue;
    possible += CHECKS[id].weight;
    lost += lossWeight(result) * LOST_SHARE[outcome];
  }
  if (possible === 0 || possible * 2 < total) {
    return { unverified: inSection.filter((r) => r.outcome === "unverified").length, checks: inSection.length };
  }
  // possible - lost is a whole or half number: exact, unlike 1 - lost / possible.
  const value = Math.round((100 * (possible - lost)) / possible);
  const partial = inSection.some((r) => r.outcome === "unverified");
  const cap = SCORE_CAPS[section];
  const capped = cap?.when.some((rule) =>
    inSection.some((r) => r.id === rule.id && (rule.outcome ?? r.outcome) === r.outcome && (rule.variant ?? r.variant) === r.variant),
  );
  return cap && capped ? { value: Math.min(value, cap.max), partial, capped: true } : { value, partial };
}

/**
 * Weighted mean of the sections that have a score, from their rounded values so the
 * report can be checked by hand. A missing or partial section makes it partial; sections
 * with a score weighing less than half of the total leave no total (same rule as above).
 */
export function totalScore(sections: Partial<Record<Section, Score>>): Score | undefined {
  const scored = (Object.keys(SECTION_WEIGHTS) as Section[]).flatMap((section) => {
    const score = sections[section];
    return score ? [{ score, weight: SECTION_WEIGHTS[section] }] : [];
  });
  const weights = scored.reduce((sum, s) => sum + s.weight, 0);
  const allWeights = Object.values(SECTION_WEIGHTS).reduce((sum, w) => sum + w, 0);
  if (weights === 0 || weights * 2 < allWeights) return undefined;
  const value = Math.round(scored.reduce((sum, s) => sum + s.score.value * s.weight, 0) / weights);
  const partial = scored.length < Object.keys(SECTION_WEIGHTS).length || scored.some((s) => s.score.partial);
  return { value, partial };
}

/**
 * The scores saved with a report (ADR-0003). Reports of catalog v1 have security only, v2 no performance;
 * from v3 performance arrives with PageSpeed, after the first save. The total is worked out when shown.
 */
export type Scores = {
  security: Score | Unscored;
  performance?: Score | Unscored;
  seo?: Score | Unscored;
  accessibility?: Score | Unscored;
};

/** Lighthouse's score; without it no score, counting the checks PageSpeed could not give. */
export function performanceScore(results: CheckResult[], lighthouse: number | null): Score | Unscored {
  if (lighthouse !== null) return { value: lighthouse, partial: false };
  const inSection = results.filter((r) => CHECKS[r.id].section === "performance");
  return { unverified: inSection.filter((r) => r.outcome === "unverified").length, checks: inSection.length };
}

/**
 * Mean of Lighthouse and the HTML checks (decided in M5). Only Lighthouse when the HTML checks have
 * no score (a page built in the browser); only the HTML checks, partial, when Lighthouse gave none.
 * lighthouse: undefined while PageSpeed has not answered yet, null when it gave no score.
 */
export function accessibilityScore(results: CheckResult[], lighthouse: number | null | undefined): Score | Unscored {
  const html = sectionScore(results, "accessibility");
  // Before PageSpeed answers: the HTML checks alone, as in M4.
  if (lighthouse === undefined) return html;
  if (lighthouse === null) {
    if ("value" in html) return { ...html, partial: true };
    const fromPageSpeed = results.filter((r) => CHECKS[r.id].section === "accessibility" && fromLighthouse(r));
    return { unverified: html.unverified + fromPageSpeed.length, checks: html.checks + fromPageSpeed.length };
  }
  if (!("value" in html)) return { value: lighthouse, partial: false };
  return { value: Math.round((lighthouse + html.value) / 2), partial: html.partial };
}

/** At the first save PageSpeed has not answered: no performance, accessibility from the HTML only. */
export function scoresOf(results: CheckResult[], pagespeed?: PageSpeedSummary): Scores {
  return {
    security: sectionScore(results, "security"),
    ...(pagespeed && { performance: performanceScore(results, pagespeed.performance) }),
    seo: sectionScore(results, "seo"),
    accessibility: accessibilityScore(results, pagespeed?.accessibility),
  };
}

export function verdict(score: number): Verdict {
  if (score >= 90) return "good";
  return score >= 60 ? "improve" : "critical";
}
