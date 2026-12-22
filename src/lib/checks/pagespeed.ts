import { CHECKS, type Outcome, type ReasonCode } from "./catalog";
import type { CheckResult } from "./result";
import { visitorsOf, type Visitor } from "./visitors";

/*
 * SPEC, "Performance" and "Accessibilità" (decided in M5). The response of PageSpeed Insights v5
 * comes from outside: every field is checked before use, and a missing one makes the check
 * "non verificato", never "ok". Field names verified on real responses (Lighthouse 13.6.0, 2026-11-30).
 */

type FieldMetric = { percentile?: unknown };
type LoadingExperience = { origin_fallback?: unknown; metrics?: Record<string, FieldMetric | undefined> };
type AuditDetails = { items?: { node?: { snippet?: unknown }; timing?: unknown; data?: unknown }[] };
type Audit = {
  title?: unknown;
  score?: unknown;
  scoreDisplayMode?: unknown;
  numericValue?: unknown;
  displayValue?: unknown;
  metricSavings?: Record<string, unknown>;
  details?: AuditDetails;
};
type Category = { score?: unknown; auditRefs?: { id?: unknown; weight?: unknown; group?: unknown }[] };

export type PageSpeedResponse = {
  loadingExperience?: LoadingExperience;
  lighthouseResult?: {
    lighthouseVersion?: unknown;
    runtimeError?: { code?: unknown };
    entities?: unknown;
    categories?: { performance?: Category; accessibility?: Category };
    audits?: Record<string, Audit | undefined>;
  };
};

/** Saved with the report: Lighthouse's scores (0–100, null when missing) and where the times come from. */
export type PageSpeedSummary = {
  performance: number | null;
  accessibility: number | null;
  /** field: real users of this page; origin: of the whole site; lab: Google's simulated phone. */
  data?: "field" | "origin" | "lab";
  /** Lighthouse's frames of the load (screenshot-thumbnails), for the arrival on the report (M6). */
  frames?: Frame[];
  /** "Chi entra" (M9); absent on older reports and when Lighthouse did not say. */
  visitors?: Visitor[];
};

/** A JPEG of the page `timing` ms after the load started. */
export type Frame = { timing: number; data: string };

/**
 * `rendered`: what Lighthouse found, on the page as the browser builds it, for the audits that
 * YuSure's own HTML checks repeat (RENDERED_AUDITS). Not saved: it corrects those checks (M7).
 */
export type PageSpeedEvaluation = { results: CheckResult[]; summary: PageSpeedSummary; rendered?: RenderedAudits };
export type RenderedAudits = Record<string, { failing: number; snippets: string[] } | undefined>;

/**
 * YuSure's HTML checks and the Lighthouse audits that check the same thing on the finished page.
 * Found in M7 on a real shop: labels and names added by JavaScript (a carousel's arrows, for one)
 * are missing from the HTML YuSure reads but there for visitors, and Lighthouse sees them.
 */
export const RENDERED_AUDITS = {
  imageAlt: ["image-alt"],
  formLabels: ["label", "select-name"],
  accessibleNames: ["button-name", "link-name"],
} as const;

// web.dev thresholds (good, poor); TBT has Lighthouse's. CLS from CrUX comes ×100 (distribution edges 10 and 25).
const LCP_MS = [2500, 4000] as const;
const CLS = [0.1, 0.25] as const;
const INP_MS = [200, 500] as const;
const TBT_MS = [200, 600] as const;

const MAX_OPPORTUNITIES = 3;
// The frames become <img src> in the report: only base64 JPEGs, few and small (8 of up to 35 KB seen on 2026-11-30).
const MAX_FRAMES = 8;
const MAX_FRAME_LENGTH = 60_000;
const JPEG_DATA_URI = /^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/;
// Time saved on these metrics ranks the opportunities: the others are not in milliseconds.
const SAVINGS_METRICS = ["LCP", "FCP", "TBT"] as const;
// Lighthouse passes an audit from 0.9.
const PASSING_SCORE = 0.9;
// Same rule as the checks from the HTML (M4): 1–2 a warning, from 3 a problem.
const PROBLEM_FROM = 3;
const SNIPPETS_SHOWN = 5;

const number = new Intl.NumberFormat("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const twoDecimals = new Intl.NumberFormat("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const seconds = (ms: number) => `${number.format(ms / 1000)} s`;
// LCP to the tenth, except just over a threshold: 2,504 s reads "più di 2,5 s", never a plain 2,5 s graded "attenzione".
const lcpSeconds = (ms: number) => {
  const edge = LCP_MS.find((e) => ms > e && Math.round(ms / 100) * 100 === e);
  return edge ? `più di ${seconds(edge)}` : seconds(ms);
};
const millis = (ms: number) => `${Math.round(ms)} ms`;

const isNumber = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

function grade(value: number, [good, poor]: readonly [number, number]): Exclude<Outcome, "unverified"> {
  if (value <= good) return "ok";
  return value <= poor ? "warning" : "problem";
}

function byCount(count: number): Exclude<Outcome, "unverified"> {
  if (count === 0) return "ok";
  return count < PROBLEM_FROM ? "warning" : "problem";
}

const unverifiedResult = (id: CheckResult["id"], reason: ReasonCode, found: string): CheckResult => ({
  id,
  outcome: "unverified",
  reason,
  found: [found],
});

/** When PageSpeed gave nothing usable: every check that depends on it, "non verificato" with the reason. */
export function pageSpeedUnverified(reason: ReasonCode, detail: string): PageSpeedEvaluation {
  return {
    results: (["lcp", "cls", "inp", "contrast", "lighthouseAccessibility"] as const).map((id) =>
      unverifiedResult(id, reason, detail),
    ),
    summary: { performance: null, accessibility: null },
  };
}

export function evaluatePageSpeed(response: PageSpeedResponse): PageSpeedEvaluation {
  const lighthouse = response.lighthouseResult;
  const runtimeError = lighthouse?.runtimeError?.code;
  if (!lighthouse || runtimeError) {
    return pageSpeedUnverified("pagespeed_failed", `Lighthouse: ${String(runtimeError ?? "nessun risultato")}`);
  }
  const audits = lighthouse.audits ?? {};
  const field = fieldTimes(response.loadingExperience);
  const times = field ? fieldResults(field) : labResults(audits);
  const filmstrip = frames(audits);
  const visitors = visitorsOf(lighthouse.entities, audits);

  return {
    results: [...times, ...opportunities(lighthouse.categories?.performance, audits), ...accessibilityResults(lighthouse.categories?.accessibility, audits)],
    rendered: renderedAudits(audits),
    summary: {
      performance: categoryScore(lighthouse.categories?.performance),
      accessibility: categoryScore(lighthouse.categories?.accessibility),
      data: field ? (field.origin ? "origin" : "field") : "lab",
      ...(filmstrip.length > 0 && { frames: filmstrip }),
      ...(visitors && { visitors }),
    },
  };
}

function categoryScore(category: Category | undefined): number | null {
  const score = category?.score;
  return isNumber(score) && score >= 0 && score <= 1 ? Math.round(score * 100) : null;
}

/** Real users' 75th percentile, only when CrUX has all three: never a mix of field and lab times. */
function fieldTimes(experience: LoadingExperience | undefined) {
  const p75 = (name: string) => experience?.metrics?.[name]?.percentile;
  const lcp = p75("LARGEST_CONTENTFUL_PAINT_MS");
  const cls = p75("CUMULATIVE_LAYOUT_SHIFT_SCORE");
  const inp = p75("INTERACTION_TO_NEXT_PAINT");
  if (!isNumber(lcp) || !isNumber(cls) || !isNumber(inp)) return undefined;
  return { lcp, clsTimes100: cls, inp, origin: experience?.origin_fallback === true };
}

function fieldResults({ lcp, clsTimes100, inp, origin }: NonNullable<ReturnType<typeof fieldTimes>>): CheckResult[] {
  const source = `Dati di utenti reali (Chrome UX Report, 75° percentile${origin ? ", di tutto il sito, non di questa pagina" : ""})`;
  const cls = clsTimes100 / 100;
  return [
    { id: "lcp", outcome: grade(lcp, LCP_MS), values: { value: lcpSeconds(lcp) }, found: [`${source}: ${lcp} ms`] },
    // Graded on the integer: 10 and 25 are exact there, 0.1 and 0.25 are not in floating point.
    {
      id: "cls",
      outcome: grade(clsTimes100, [CLS[0] * 100, CLS[1] * 100]),
      values: { value: twoDecimals.format(cls) },
      found: [`${source}: ${twoDecimals.format(cls)}`],
    },
    { id: "inp", outcome: grade(inp, INP_MS), values: { value: millis(inp) }, found: [`${source}: ${inp} ms`] },
  ];
}

function labResults(audits: Record<string, Audit | undefined>): CheckResult[] {
  const lab = (id: CheckResult["id"], auditId: string, thresholds: readonly [number, number], format: (v: number) => string) => {
    const value = audits[auditId]?.numericValue;
    if (!isNumber(value)) return unverifiedResult(id, "pagespeed_failed", `Lighthouse: ${auditId} assente`);
    return {
      id,
      outcome: grade(value, thresholds),
      values: { value: format(value) },
      found: [`Test di Google su un telefono simulato (${auditId}): ${format(value)}`],
    } satisfies CheckResult;
  };
  return [
    lab("lcp", "largest-contentful-paint", LCP_MS, lcpSeconds),
    lab("cls", "cumulative-layout-shift", CLS, (v) => twoDecimals.format(v)),
    unverifiedResult("inp", "no_field_data", "Chrome UX Report: nessun dato per questa pagina né per il sito"),
    lab("tbt", "total-blocking-time", TBT_MS, millis),
  ];
}

/** The frames Lighthouse took while the page loaded, if they are what they claim to be. */
function frames(audits: Record<string, Audit | undefined>): Frame[] {
  const items = audits["screenshot-thumbnails"]?.details?.items ?? [];
  return items
    .flatMap(({ timing, data }) =>
      isNumber(timing) && typeof data === "string" && data.length <= MAX_FRAME_LENGTH && JPEG_DATA_URI.test(data) ? [{ timing, data }] : [],
    )
    .slice(0, MAX_FRAMES);
}

/** The failing audits that would save the most time, at most 3. */
function opportunities(category: Category | undefined, audits: Record<string, Audit | undefined>): CheckResult[] {
  const known: Record<string, unknown> = CHECKS.opportunity.variants;
  const candidates = (category?.auditRefs ?? []).flatMap((ref) => {
    const id = ref.id;
    const audit = typeof id === "string" ? audits[id] : undefined;
    if (typeof id !== "string" || !audit || audit.scoreDisplayMode !== "metricSavings") return [];
    if (!isNumber(audit.score) || audit.score >= PASSING_SCORE || typeof audit.title !== "string") return [];
    const savings = Math.max(0, ...SAVINGS_METRICS.map((metric) => audit.metricSavings?.[metric]).filter(isNumber));
    return savings > 0 ? [{ id, title: audit.title, savings, displayValue: audit.displayValue }] : [];
  });
  // Stable sort: equal savings keep Lighthouse's order.
  return candidates
    .sort((a, b) => b.savings - a.savings)
    .slice(0, MAX_OPPORTUNITIES)
    .map(({ id, title, savings, displayValue }) => ({
      id: "opportunity",
      outcome: "warning",
      ...(id in known && { variant: id }),
      values: { title, audit: id },
      found: [
        `Lighthouse: ${title} (${id})`,
        `Tempo risparmiato stimato: fino a ${seconds(savings)}`,
        ...(typeof displayValue === "string" ? [displayValue] : []),
      ],
    }));
}

function accessibilityResults(category: Category | undefined, audits: Record<string, Audit | undefined>): CheckResult[] {
  if (!category?.auditRefs) {
    return [
      unverifiedResult("contrast", "pagespeed_failed", "Lighthouse: categoria accessibilità assente"),
      unverifiedResult("lighthouseAccessibility", "pagespeed_failed", "Lighthouse: categoria accessibilità assente"),
    ];
  }
  const failed = category.auditRefs.flatMap((ref) => {
    const audit = typeof ref.id === "string" ? audits[ref.id] : undefined;
    // Weight 0: shown by Lighthouse but outside its score.
    if (!audit || !isNumber(ref.weight) || ref.weight === 0) return [];
    const failing = (audit.scoreDisplayMode === "binary" || audit.scoreDisplayMode === "numeric") && isNumber(audit.score) && audit.score < 1;
    return failing ? [{ id: ref.id as string, audit }] : [];
  });

  const contrastAudit = audits["color-contrast"];
  const contrastFailed = failed.find((f) => f.id === "color-contrast");
  const elements = contrastFailed?.audit.details?.items ?? [];
  const contrast: CheckResult = !contrastAudit
    ? unverifiedResult("contrast", "pagespeed_failed", "Lighthouse: color-contrast assente")
    : {
        id: "contrast",
        outcome: contrastFailed ? byCount(Math.max(1, elements.length)) : "ok",
        found: contrastFailed
          ? [
              `Elementi con contrasto insufficiente: ${elements.length}`,
              ...elements.flatMap((item) => (typeof item.node?.snippet === "string" ? [item.node.snippet] : [])).slice(0, SNIPPETS_SHOWN),
            ]
          : [`Lighthouse color-contrast: ${contrastAudit.scoreDisplayMode === "notApplicable" ? "nessun testo da controllare" : "superato"}`],
      };

  // The audits YuSure's own checks repeat are not counted twice: they correct those checks (renderedAudits).
  const repeated: readonly string[] = Object.values(RENDERED_AUDITS).flat();
  const others = failed.filter((f) => f.id !== "color-contrast" && !repeated.includes(f.id));
  const otherResult: CheckResult = {
    id: "lighthouseAccessibility",
    outcome: byCount(others.length),
    found: others.length
      ? others.map(({ id, audit }) => {
          const count = audit.details?.items?.length;
          return `${typeof audit.title === "string" ? audit.title : id} (${id}${count ? `, ${count} elementi` : ""})`;
        })
      : ["Lighthouse: nessun altro controllo di accessibilità fallito"],
  };
  return [contrast, otherResult];
}

/** The audits of RENDERED_AUDITS that Lighthouse ran: how many elements fail, and a few of them. */
function renderedAudits(audits: Record<string, Audit | undefined>): RenderedAudits {
  const ids: readonly string[] = Object.values(RENDERED_AUDITS).flat();
  return Object.fromEntries(
    ids.flatMap((id) => {
      const audit = audits[id];
      if (!audit) return [];
      // notApplicable: no such element on the finished page, so nothing fails.
      if (audit.scoreDisplayMode === "notApplicable") return [[id, { failing: 0, snippets: [] }]];
      if (!isNumber(audit.score)) return [];
      const items = audit.score < 1 ? (audit.details?.items ?? []) : [];
      const snippets = items.flatMap((item) => (typeof item.node?.snippet === "string" ? [item.node.snippet] : [])).slice(0, SNIPPETS_SHOWN);
      return [[id, { failing: audit.score < 1 ? Math.max(1, items.length) : 0, snippets }]];
    }),
  );
}

/**
 * The first phase's HTML checks, corrected by Lighthouse where it checked the same thing on the
 * finished page (RENDERED_AUDITS): its outcome counts, because it is what visitors get. A check
 * whose audits Lighthouse did not run stays as YuSure read it.
 */
export function withRenderedPage(results: readonly CheckResult[], rendered: RenderedAudits | undefined): CheckResult[] {
  if (!rendered) return [...results];
  return results.map((result) => {
    const auditIds = (RENDERED_AUDITS as Record<string, readonly string[]>)[result.id];
    if (!auditIds) return result;
    const audits = auditIds.map((id) => rendered[id]);
    if (audits.some((audit) => audit === undefined)) return result;
    const failing = audits.reduce((sum, audit) => sum + audit!.failing, 0);
    const note = `Lighthouse, sulla pagina finita (${auditIds.join(", ")}): ${failing === 0 ? "superato" : `${failing} elementi senza`}`;
    // A form field without a label is a problem even alone (decided in M4).
    const outcome: Outcome = failing === 0 ? "ok" : result.id === "formLabels" ? "problem" : byCount(failing);
    const before = result.outcome === "unverified" ? [] : [`HTML letto da YuSure: ${result.found[0] ?? ""}`];
    return {
      id: result.id,
      outcome,
      found: [note, ...audits.flatMap((audit) => audit!.snippets).slice(0, SNIPPETS_SHOWN), ...before],
    };
  });
}
