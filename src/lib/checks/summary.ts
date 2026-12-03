import { ACTIONS, CHECKS, fillText, SUMMARY_SECTION_NAMES, SUMMARY_TEXTS, type Action, type Section } from "./catalog";
import type { CheckResult } from "./result";
import { isRecommended, lossWeight, SECTION_WEIGHTS } from "./score";

/*
 * The summary at the top of the report (decided in M6). Computed, never written by a model:
 * problems first, then warnings that are not "Consigliato", by weight inside the section times
 * the section's weight. Checks fixed in the same place count once. Unverified checks never
 * become priorities: they are only counted.
 */

export const MAX_PRIORITIES = 3;
// The "Buono" threshold of score.ts (verdict).
const GOOD_SCORE = 90;

export type Priority = { result: CheckResult; action: Action; section: Section };
export type Summary = {
  sentence?: string;
  priorities: Priority[];
  rest?: string;
  pending: boolean;
};

export function actionOf(result: CheckResult): Action {
  const { id, variant, outcome } = result;
  const action = (variant && ACTIONS[`${id}.${variant}`]) || ACTIONS[`${id}.${outcome}`] || ACTIONS[id];
  if (!action) throw new Error(`No action in the catalog for ${id}`);
  return action;
}

/** How much fixing a result is worth: its weight in the section times the section's weight. */
export function importance(result: CheckResult): number {
  const share = result.outcome === "problem" ? 1 : 0.5;
  return lossWeight(result) * SECTION_WEIGHTS[CHECKS[result.id].section] * share;
}

/** "a", "a e b", "a, b e c". */
function joinItalian(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} e ${items[items.length - 1]}`;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function count(n: number, one: string, many: string): string | undefined {
  if (n === 0) return undefined;
  return n === 1 ? one : fillText(many, { count: String(n) });
}

/**
 * `sections`: the sections the report shows a score for, in report order. While PageSpeed has
 * not answered (`pending`) performance is left out and the summary says it will update.
 * `scores`: a section under 90 ("Da migliorare" or "Critico") never reads as fine in the sentence,
 * even when what it lacks is only "Consigliato" (Lighthouse's score with good real-user times).
 * `null` is a section shown "Senza punteggio": it never reads as fine either, since too few of its
 * checks ran to say so.
 */
export function summarize(
  results: readonly CheckResult[],
  sections: readonly Section[],
  pending: boolean,
  scores: Partial<Record<Section, number | null>> = {},
): Summary {
  const shown = sections.filter((section) => !(pending && section === "performance"));
  const inShown = results.filter((r) => shown.includes(CHECKS[r.id].section));
  const failing = inShown.filter((r) => r.outcome === "problem" || r.outcome === "warning");
  const actionable = failing
    .filter((r) => !isRecommended(r))
    .sort((a, b) => importance(b) - importance(a) || (a.outcome === "problem" ? -1 : 1));

  const priorities: Priority[] = [];
  const fixes = new Set<string>();
  let others = 0;
  for (const result of actionable) {
    const action = actionOf(result);
    const fix = action.fix ?? action.title;
    if (fixes.has(fix)) continue;
    fixes.add(fix);
    if (priorities.length < MAX_PRIORITIES) priorities.push({ result, action, section: CHECKS[result.id].section });
    else others++;
  }

  const bad = shown.filter(
    (section) => actionable.some((r) => CHECKS[r.id].section === section) || (typeof scores[section] === "number" && scores[section] < GOOD_SCORE),
  );
  const good = shown.filter(
    (section) =>
      !bad.includes(section) &&
      scores[section] !== null &&
      inShown.some((r) => CHECKS[r.id].section === section && r.outcome !== "unverified"),
  );
  const names = (list: Section[]) => joinItalian(list.map((s) => SUMMARY_SECTION_NAMES[s]));
  const values = {
    good: names(good),
    bad: names(bad),
    goodVerb: good.length === 1 ? SUMMARY_TEXTS.goodVerbOne : SUMMARY_TEXTS.goodVerbMany,
    badVerb: bad.length === 1 ? SUMMARY_TEXTS.badVerbOne : SUMMARY_TEXTS.badVerbMany,
  };
  const template =
    bad.length === 0 ? (good.length > 0 ? SUMMARY_TEXTS.allGood : undefined) : good.length > 0 ? SUMMARY_TEXTS.mixed : SUMMARY_TEXTS.allBad;
  const sentence = template && capitalize(fillText(template, values));

  const restItems = [
    count(others, SUMMARY_TEXTS.othersOne, SUMMARY_TEXTS.others),
    count(failing.filter(isRecommended).length, SUMMARY_TEXTS.recommendedOne, SUMMARY_TEXTS.recommended),
    count(inShown.filter((r) => r.outcome === "unverified").length, SUMMARY_TEXTS.unverifiedOne, SUMMARY_TEXTS.unverified),
  ].filter((item): item is string => item !== undefined);
  const rest = restItems.length > 0 ? fillText(SUMMARY_TEXTS.rest, { list: joinItalian(restItems) }) : undefined;

  return { sentence, priorities, rest, pending };
}
