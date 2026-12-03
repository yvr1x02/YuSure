import {
  CHECKS,
  EFFORT_LABELS,
  FIX_HELP_TEXTS as T,
  fillText,
  OUTCOME_LABELS,
  SECTION_LABELS,
  VERDICT_LABELS,
  WHO_LABELS,
  type CheckDefinition,
  type Section,
} from "./catalog";
import type { CheckResult } from "./result";
import type { ScanReport } from "./scan";
import { isRecommended, totalScore, verdict, type Score, type Scores } from "./score";
import { actionOf, importance } from "./summary";
import { headlineOf, explanationOf } from "./texts";

/*
 * "Aiuto per sistemare" (M8): instructions for whoever runs the site and a prompt for an AI
 * assistant, both computed from the saved report and the catalog, never written by a model.
 * What was read from the scanned site is untrusted: it is cut short, stripped of the prompt's
 * delimiters and, in the prompt, declared as data.
 */

export const MAX_LINE = 300;
export const MAX_LINES = 8;

export type FixHelp = { guide: string; prompt: string; fileName: string };

const SECTIONS: Section[] = ["security", "performance", "seo", "accessibility"];

const dateFormat = new Intl.DateTimeFormat("it-IT", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Rome" });

/** A value read from the site, safe to quote: no backticks (the prompt's fences), no control characters, short. */
export function quoteValue(line: string): string {
  const clean = line
    .replace(/`/g, "'")
    .replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length > MAX_LINE ? `${clean.slice(0, MAX_LINE - 1)}…` : clean;
}

function foundLines(result: CheckResult): string[] {
  const lines = result.found.slice(0, MAX_LINES).map(quoteValue);
  const more = result.found.length - MAX_LINES;
  return more > 0 ? [...lines, fillText(T.foundMore, { count: String(more) })] : lines;
}

/** What needs work, most important first, as in "Cosa fare"; "Consigliato" ones apart, after. */
export function itemsToFix(results: readonly CheckResult[]) {
  const failing = results
    .filter((r) => r.outcome === "problem" || r.outcome === "warning")
    .sort((a, b) => importance(b) - importance(a) || (a.outcome === "problem" ? -1 : 1));
  return { main: failing.filter((r) => !isRecommended(r)), recommended: failing.filter(isRecommended) };
}

/**
 * The two texts, or nothing while PageSpeed is still measuring (the list would change) or when
 * there is nothing to fix. `{link}` stays in both: the browser puts the report's address there.
 */
export function buildFixHelp(report: ScanReport, scores: Scores, pending: boolean): FixHelp | undefined {
  if (pending) return undefined;
  const { main, recommended } = itemsToFix(report.results);
  if (main.length + recommended.length === 0) return undefined;

  const url = new URL(report.url);
  const values = { host: url.hostname, url: report.url, date: dateFormat.format(new Date(report.scannedAt)) };
  const unverified = report.results.filter((r) => r.outcome === "unverified").length;
  const unverifiedLine =
    unverified === 0 ? undefined : unverified === 1 ? T.unverifiedOne : fillText(T.unverified, { count: String(unverified) });
  const scoreLines = scoresOf(scores);

  const guide = [
    fillText(T.guideTitle, values),
    "",
    fillText(T.guideScanned, values),
    fillText(T.reportLink, { link: "{link}" }),
    ...scoreLines,
    "",
    ...(main.length > 0 ? [T.toFix, "", ...main.flatMap((r, i) => guideItem(r, i + 1))] : []),
    ...(recommended.length > 0 ? [T.recommended, "", ...recommended.flatMap((r, i) => guideItem(r, main.length + i + 1))] : []),
    ...(unverifiedLine ? [unverifiedLine, ""] : []),
    T.guideFooter,
  ].join("\n");

  const prompt = [
    fillText(T.promptOpening, values),
    fillText(T.reportLink, { link: "{link}" }),
    ...scoreLines,
    "",
    T.promptRulesTitle,
    ...T.promptRules.map((rule) => `- ${rule}`),
    "",
    ...(main.length > 0 ? [T.promptIssues, "", ...main.flatMap((r, i) => promptItem(r, i + 1))] : []),
    ...(recommended.length > 0
      ? [T.promptRecommended, "", ...recommended.flatMap((r, i) => promptItem(r, main.length + i + 1))]
      : []),
    ...(unverifiedLine ? [unverifiedLine] : []),
  ]
    .join("\n")
    .trimEnd();

  return { guide, prompt, fileName: fillText(T.fileName, { host: url.hostname.replace(/[^a-z0-9.-]/gi, "-") }) };
}

function scoresOf(scores: Scores): string[] {
  const scored = Object.fromEntries(
    SECTIONS.flatMap((s) => {
      const score = scores[s];
      return score && "value" in score ? [[s, score]] : [];
    }),
  ) as Partial<Record<Section, Score>>;
  const total = scores.performance ? totalScore(scored) : undefined;
  const list = SECTIONS.flatMap((s) => {
    const score = scores[s];
    if (!score) return [];
    return [`${SECTION_LABELS[s]} ${"value" in score ? score.value : T.noScore}`];
  }).join(", ");
  return [
    ...(total ? [fillText(T.scoresLine, { total: String(total.value), verdict: VERDICT_LABELS[verdict(total.value)] })] : []),
    fillText(T.sectionsLine, { list }),
  ];
}

function tag(result: CheckResult): string {
  return `${OUTCOME_LABELS[result.outcome]} · ${SECTION_LABELS[CHECKS[result.id].section]}`;
}

function guideItem(result: CheckResult, n: number): string[] {
  const check: CheckDefinition = CHECKS[result.id];
  const action = actionOf(result);
  const explanation = explanationOf(result);
  return [
    `${n}. ${action.title} [${tag(result)}]`,
    `   ${T.what}: ${headlineOf(result)}.${explanation ? ` ${explanation}` : ""}`,
    `   ${T.todo}: ${action.detail}`,
    `   ${T.who}: ${WHO_LABELS[action.who]} · ${T.effort}: ${EFFORT_LABELS[action.effort]}`,
    `   ${T.found}:`,
    ...foundLines(result).map((line) => `     - ${line}`),
    `   ${T.expected}: ${check.expected}`,
    `   ${T.docs}: ${check.docs}`,
    "",
  ];
}

function promptItem(result: CheckResult, n: number): string[] {
  const check: CheckDefinition = CHECKS[result.id];
  const action = actionOf(result);
  const explanation = explanationOf(result);
  return [
    `${n}. ${headlineOf(result)} [${tag(result)}]`,
    ...(explanation ? [explanation] : []),
    `${T.promptSuggestion}: ${action.title}. ${action.detail}`,
    `${T.expected}: ${check.expected}`,
    `${T.found}:`,
    "```",
    ...foundLines(result),
    "```",
    "",
  ];
}
