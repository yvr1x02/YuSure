import { CHECKS, type CheckId, type Outcome, type Section } from "./catalog";
import type { PageSpeedSummary } from "./pagespeed";
import type { CheckResult } from "./result";
import { totalScore, type Score, type Scores, type Unscored } from "./score";
import { MAX_VISITORS, type Visitor } from "./visitors";

/*
 * "Dall'ultima volta" (M10, ADR-0006): what changed since the previous scan of the same page.
 * It only says what both scans measured in the same way: anything else would be a guess.
 */

/** The parts of a saved scan that can be compared. */
export type Comparable = {
  report: { scannedAt: string; results: CheckResult[]; errorStatus?: number; readOverHttp?: string };
  scores: Scores;
  catalogVersion: number;
  pagespeed?: PageSpeedSummary;
};

export type Change = { before: number; after: number };

export type Comparison = {
  /** When the previous scan was made. */
  since: string;
  total?: Change;
  sections: ({ section: Section } & Change)[];
  /** Results as they are now, better or worse than before. */
  better: CheckResult[];
  worse: CheckResult[];
  /** Absent when one of the two scans does not say who came in, or its list is cut. */
  visitors?: { arrived: string[]; left: Visitor[] };
};

/** Two runs of Lighthouse on the same page give different performance scores: below this it may be chance. */
export const PERFORMANCE_NOISE = 10;
/** What that noise can move in the total, where performance counts for a quarter: 2.5, rounded up. */
export const TOTAL_NOISE = 3;

const RANK: Record<Exclude<Outcome, "unverified">, number> = { problem: 0, warning: 1, ok: 2 };
const TIMES: readonly CheckId[] = ["lcp", "cls", "inp", "tbt"];

export function compareScans(previous: Comparable, current: Comparable): Comparison | undefined {
  // An error page, or the http version, is another page.
  if (previous.report.errorStatus || current.report.errorStatus) return undefined;
  if (Boolean(previous.report.readOverHttp) !== Boolean(current.report.readOverHttp)) return undefined;

  const visitors = compareVisitors(previous.pagespeed?.visitors, current.pagespeed?.visitors);
  return {
    since: previous.report.scannedAt,
    ...compareScores(previous, current),
    ...compareResults(previous, current),
    ...(visitors && { visitors }),
  };
}

/** Whether there is anything to tell besides "nothing changed". */
export const hasChanges = ({ total, sections, better, worse, visitors }: Comparison): boolean =>
  Boolean(total) || [sections, better, worse, visitors?.arrived ?? [], visitors?.left ?? []].some(({ length }) => length > 0);

const complete = (score: Score | Unscored | undefined): Score | undefined => (score && "value" in score && !score.partial ? score : undefined);

/** Scores of the same catalog only (another one weighs other checks), and never a partial one. */
function compareScores(previous: Comparable, current: Comparable): Pick<Comparison, "total" | "sections"> {
  if (previous.catalogVersion !== current.catalogVersion) return { sections: [] };
  const sections = (["security", "performance", "seo", "accessibility"] as const).flatMap((section) => {
    const [before, after] = [complete(previous.scores[section]), complete(current.scores[section])];
    return before && after ? [{ section, before, after }] : [];
  });
  const total = (side: "before" | "after") => totalScore(Object.fromEntries(sections.map((entry) => [entry.section, entry[side]])));
  const [before, after] = [total("before"), total("after")];
  // Only with all four sections: otherwise it is not the total the report shows.
  const comparable = before && after && !before.partial && !after.partial && Math.abs(after.value - before.value) >= TOTAL_NOISE;
  return {
    ...(comparable && { total: { before: before.value, after: after.value } }),
    sections: sections
      .map(({ section, before, after }) => ({ section, before: before.value, after: after.value }))
      .filter(({ section, before, after }) => Math.abs(after - before) >= (section === "performance" ? PERFORMANCE_NOISE : 1)),
  };
}

function compareResults(previous: Comparable, current: Comparable): Pick<Comparison, "better" | "worse"> {
  // Times of one lab run change by chance, and real users' times cannot be set against them.
  const timesCount = previous.pagespeed?.data === current.pagespeed?.data && current.pagespeed?.data !== "lab";
  const before = new Map(previous.report.results.map((result) => [result.id, result.outcome]));
  const moved = current.report.results.flatMap((result) => {
    const old = before.get(result.id);
    // Several opportunities share one id, and they change with every run.
    if (!old || result.id === "opportunity" || (TIMES.includes(result.id) && !timesCount)) return [];
    if (old === "unverified" || result.outcome === "unverified") return [];
    return [{ result, step: RANK[result.outcome] - RANK[old] }];
  });
  const byWeight = (a: { result: CheckResult }, b: { result: CheckResult }) => CHECKS[b.result.id].weight - CHECKS[a.result.id].weight;
  const pick = (wanted: (step: number) => boolean) =>
    moved
      .filter(({ step }) => wanted(step))
      .sort(byWeight)
      .map(({ result }) => result);
  return { better: pick((step) => step > 0), worse: pick((step) => step < 0) };
}

function compareVisitors(previous: Visitor[] | undefined, current: Visitor[] | undefined): Comparison["visitors"] {
  // In a list that was cut, who is missing may simply be past the end.
  if (!previous || !current || previous.length === MAX_VISITORS || current.length === MAX_VISITORS) return undefined;
  const [before, now] = [new Set(previous.map(({ name }) => name)), new Set(current.map(({ name }) => name))];
  return {
    arrived: current.filter(({ name }) => !before.has(name)).map(({ name }) => name),
    left: previous.filter(({ name }) => !now.has(name)),
  };
}
