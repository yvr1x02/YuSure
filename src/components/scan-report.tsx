import { Fragment, type ReactNode } from "react";

import { BreakableUrl } from "@/components/breakable-url";
import { Comparison } from "@/components/comparison";
import { FixHelp } from "@/components/fix-help";
import { PageSkeleton } from "@/components/page-outline";
import { Visitors } from "@/components/visitors";
import { WaitingPanel } from "@/components/waiting-panel";

import {
  CHECKS,
  fillText,
  OUTCOME_LABELS,
  CATALOG_VERSION,
  EFFORT_LABELS,
  SUMMARY_TEXTS,
  WHO_LABELS,
  ERROR_PAGE_NOTE,
  READ_OVER_HTTP_NOTE,
  RECOMMENDED_LABEL,
  REPORT_TEXTS,
  SCORE_TEXTS,
  SECTION_LABELS,
  VERDICT_LABELS,
  WAIT_TEXTS,
  type CheckDefinition,
  type Outcome,
  type Section,
} from "@/lib/checks/catalog";
import type { Comparison as Changes } from "@/lib/checks/compare";
import { buildFixHelp, type FixHelp as FixHelpTexts } from "@/lib/checks/fix-guide";
import type { Frame, PageSpeedSummary } from "@/lib/checks/pagespeed";
import type { CheckResult } from "@/lib/checks/result";
import type { ScanReport as Report } from "@/lib/checks/scan";
import { summarize, type Summary } from "@/lib/checks/summary";
import { describeVisitor } from "@/lib/checks/visitors";
import { explanationOf, headlineOf } from "@/lib/checks/texts";
import {
  isRecommended,
  sectionScore,
  totalScore,
  verdict,
  type Score,
  type Scores,
  type Unscored,
} from "@/lib/checks/score";

// Outcome is never colour alone: icon and word too (docs/DESIGN.md, WCAG 1.4.1).
const OUTCOME_STYLE: Record<Outcome, { icon: string; className: string }> = {
  ok: { icon: "✓", className: "text-status-ok border-solid" },
  warning: { icon: "!", className: "text-status-warn border-solid" },
  problem: { icon: "✕", className: "text-status-bad border-solid" },
  unverified: { icon: "?", className: "text-status-unknown border-dashed" },
};

const scannedAtFormat = new Intl.DateTimeFormat("it-IT", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Europe/Rome",
});

/** The report page's content. Scores come saved with the report; texts from the catalog (ADR-0003). */
export function ScanReport({
  report,
  scores,
  catalogVersion = CATALOG_VERSION,
  pagespeed,
  pending = false,
  actions,
  houseSrc,
  comparison,
}: {
  report: Report;
  scores: Scores;
  /** Of the saved report: an older one lacks checks added since (ADR-0003). */
  catalogVersion?: number;
  /** Lighthouse's scores and where the times come from, once PageSpeed has answered. */
  pagespeed?: PageSpeedSummary;
  /** PageSpeed has not answered yet: its part shows a waiting message (ADR-0003). */
  pending?: boolean;
  actions?: ReactNode;
  /** The picture of "Chi entra" for this report. */
  houseSrc?: string;
  /** With the previous scan of the same page, when there is one (M10). */
  comparison?: Changes;
}) {
  const url = new URL(report.url);
  // Weights add up to 100 inside each section: across sections, the section's own weight counts too.
  // Sections with a saved score, in report order. Reports before catalog v3 have no performance.
  const sections = (["security", "performance", "seo", "accessibility"] as const).flatMap((section) => {
    const score = scores[section];
    const results = report.results.filter((r) => CHECKS[r.id].section === section);
    return score && results.length > 0 ? [{ section, score, results }] : [];
  });
  const scored = Object.fromEntries(sections.flatMap(({ section, score }) => ("value" in score ? [[section, score]] : [])));
  // Only once PageSpeed has answered (SPEC, "Punteggio"): not on older reports, not while waiting.
  const total = scores.performance ? totalScore(scored) : undefined;

  return (
    <section aria-labelledby="report-title" className="flex flex-col gap-6">
      <div className="flex flex-col gap-1">
        <h1 id="report-title" className="font-display text-4xl font-light tracking-tight sm:text-5xl">
          Risultati per {url.hostname}
        </h1>
        <p className="text-ink-muted">
          Analizzato il {scannedAtFormat.format(new Date(report.scannedAt))}:{" "}
          <BreakableUrl url={report.url} />
        </p>
        {report.errorStatus && (
          <p className="mt-2 max-w-text font-medium">{fillText(ERROR_PAGE_NOTE, { status: String(report.errorStatus) })}</p>
        )}
        {report.readOverHttp && <p className="mt-2 max-w-text">{READ_OVER_HTTP_NOTE}</p>}
        {catalogVersion < CATALOG_VERSION && <p className="mt-2 max-w-text">{REPORT_TEXTS.olderCatalog}</p>}
        {total && (
          <div className="mt-4 flex flex-col gap-1">
            <p className="font-medium">{SCORE_TEXTS.total}</p>
            <ScoreLine score={total} size="total" />
            {total.partial && <p className="text-ink-muted">{SCORE_TEXTS.partial}</p>}
            <p className="text-sm text-ink-muted">{SCORE_TEXTS.totalExplained}</p>
          </div>
        )}
      </div>
      {actions}
      <ReportSummary
        summary={summarize(
          report.results,
          sections.map(({ section }) => section),
          pending,
          Object.fromEntries(sections.map(({ section, score }) => [section, "value" in score ? score.value : null])),
        )}
        fixHelp={buildFixHelp(report, scores, pending)}
      />
      {comparison && (
        <Comparison
          comparison={comparison}
          arrivedLabels={(pagespeed?.visitors ?? []).filter(({ name }) => comparison.visitors?.arrived.includes(name)).map((visitor) => describeVisitor(visitor).label)}
        />
      )}
      <SectionCards sections={sections} pending={pending} />
      {sections.map(({ section, score, results }) => (
        <Fragment key={section}>
          <ReportSection
            section={section}
            score={score}
            results={results}
            notes={notesOf(section, report.results, pagespeed, pending)}
            frames={section === "performance" ? pagespeed?.frames : undefined}
          />
          {section === "security" && pending && <PendingPerformance report={report} />}
        </Fragment>
      ))}
      <Visitors
        visitors={pagespeed?.visitors}
        pending={pending}
        houseSrc={houseSrc}
        changes={comparison?.visitors}
        // PageSpeed failed: said openly, an empty section would read as good news. Older reports have no section.
        failure={pagespeed?.performance === null ? report.results.find((r) => r.id === "lcp")?.reason : undefined}
      />
      {/* A neutral signature, no invitation to propose work (ADR-0003, Vercel Hobby). */}
      <p className="mt-8 border-t border-edge-subtle pt-6 text-sm text-ink-subtle">
        <a href={REPORT_TEXTS.signatureUrl} className="underline-offset-4 hover:text-ink hover:underline">
          {REPORT_TEXTS.signature}
        </a>
      </p>
    </section>
  );
}

const CHAPTERS: Record<Section, string> = { security: "01", performance: "02", seo: "03", accessibility: "04" };

/** The four sections at a glance, each a link to its part of the report (decided in M6). */
function SectionCards({ sections, pending }: { sections: { section: Section; score: Score | Unscored }[]; pending: boolean }) {
  const all: Section[] = ["security", "performance", "seo", "accessibility"];
  const shown = all.filter((section) => sections.some((s) => s.section === section) || (pending && section === "performance"));
  if (shown.length < 2) return null;
  return (
    <nav aria-label={REPORT_TEXTS.sectionsNav}>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {shown.map((section) => {
          const score = sections.find((s) => s.section === section)?.score;
          const value = score && "value" in score ? score.value : undefined;
          return (
            <li key={section}>
              <a
                href={`#section-${section}`}
                className="flex h-full flex-col gap-1 rounded-xl border border-edge-subtle bg-surface p-4 transition-colors hover:border-edge"
              >
                <span className="text-sm text-ink-muted">
                  <span aria-hidden="true" className="tabular-nums">{CHAPTERS[section]} </span>
                  {SECTION_LABELS[section]}
                </span>
                {value !== undefined ? (
                  <>
                    <span className="font-display text-3xl font-extrabold tabular-nums">
                      {value}
                      <span className="sr-only"> su 100, {VERDICT_LABELS[verdict(value)]}</span>
                    </span>
                    <span aria-hidden="true" className="h-1 overflow-hidden rounded-full bg-surface-raised">
                      <span className={`block h-full ${BAR_COLOR[verdict(value)]}`} style={{ width: `${value}%` }} />
                    </span>
                  </>
                ) : (
                  <span className="text-sm text-ink-muted">
                    {/* Accessibility waits for Lighthouse too when YuSure could not read the page itself. */}
                    {pending && (section === "performance" || section === "accessibility") ? REPORT_TEXTS.measuring : REPORT_TEXTS.noScore}
                  </span>
                )}
              </a>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/**
 * "Cosa fare" (decided in M6): one sentence on the areas, then at most three things to do, in
 * order, each with who usually does it and how much work it is. Computed in summary.ts.
 */
function ReportSummary({ summary, fixHelp }: { summary: Summary; fixHelp?: FixHelpTexts }) {
  if (!summary.sentence && summary.priorities.length === 0) return null;
  return (
    <div aria-labelledby="summary-title" role="region" className="flex flex-col gap-4 rounded-2xl bg-surface-raised p-5 sm:p-6">
      <div className="flex flex-col gap-1">
        <h2 id="summary-title" className="text-xl font-semibold">
          {SUMMARY_TEXTS.title}
        </h2>
        {summary.sentence && <p className="max-w-text text-ink-muted">{summary.sentence}</p>}
        {summary.pending && <p className="max-w-text text-sm text-ink-muted">{SUMMARY_TEXTS.pending}</p>}
      </div>
      {summary.priorities.length > 0 ? (
        <>
          <p className="sr-only">{SUMMARY_TEXTS.intro}</p>
          <ol className="flex flex-col gap-3">
            {summary.priorities.map(({ result, action, section }, index) => {
              const style = OUTCOME_STYLE[result.outcome];
              return (
                <li key={anchorOf(result)} className="grid grid-cols-[1.75rem_1fr] gap-x-3 rounded-xl border border-edge-subtle p-4">
                  <span aria-hidden="true" className={`font-display text-2xl leading-none font-light ${style.className}`}>
                    {index + 1}
                  </span>
                  <div className="flex min-w-0 flex-col gap-1">
                    <a href={`#${anchorOf(result)}`} className="font-medium underline-offset-4 hover:underline">
                      {action.title}
                    </a>
                    <p className="text-sm text-ink-muted">{action.detail}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                      <span className="rounded-md border border-edge px-2 py-0.5">{WHO_LABELS[action.who]}</span>
                      <span className="rounded-md border border-edge px-2 py-0.5">{EFFORT_LABELS[action.effort]}</span>
                      <span className={style.className}>
                        {OUTCOME_LABELS[result.outcome]} · {SECTION_LABELS[section]}
                      </span>
                    </p>
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      ) : (
        <p className="font-medium">{SUMMARY_TEXTS.nothingUrgent}</p>
      )}
      {summary.rest && <p className="text-sm text-ink-muted">{summary.rest}</p>}
      {summary.priorities.length > 0 && <p className="text-xs text-ink-subtle">{SUMMARY_TEXTS.estimates}</p>}
      {fixHelp && <FixHelp {...fixHelp} />}
    </div>
  );
}

/** The wait for PageSpeed (docs/DESIGN.md, "L'attesa"): the page as YuSure read it, what Google does, the time. */
function PendingPerformance({ report }: { report: Report }) {
  return (
    <section aria-labelledby="section-performance" className="flex scroll-mt-6 flex-col gap-3 pt-6">
      <h2 id="section-performance" className="flex items-baseline gap-3 text-2xl font-semibold">
        <span aria-hidden="true" className="font-display text-3xl font-extralight text-ink-subtle tabular-nums">
          {CHAPTERS.performance}
        </span>
        {SECTION_LABELS.performance}
      </h2>
      <p role="status" className="max-w-text">
        {SCORE_TEXTS.pagespeedPending}
      </p>
      <WaitingPanel since={new Date(report.scannedAt).getTime()}>
        <div className="grid gap-4 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          {report.outline && <PageSkeleton outline={report.outline} />}
          <div className="flex flex-col gap-2">
            <p className="font-medium">{WAIT_TEXTS.googleTitle}</p>
            <ul className="flex list-disc flex-col gap-1.5 pl-5 text-ink-muted">
              {WAIT_TEXTS.google.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        </div>
      </WaitingPanel>
    </section>
  );
}

// Each frame shows up after the previous one; the performance bar fills once the last is there.
const FRAME_DELAY_MS = 120;
const seconds = new Intl.NumberFormat("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** How the page appeared on Google's phone (screenshot-thumbnails), in order, with the time of each. */
function Filmstrip({ frames: all }: { frames: Frame[] }) {
  const frames = changedFrames(all);
  const still = frames.length === 1 && all.length > 1;
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="text-sm text-ink-muted">
        {still ? fillText(WAIT_TEXTS.framesStill, { seconds: seconds.format(frames[0].timing / 1000) }) : WAIT_TEXTS.framesTitle}
      </figcaption>
      <ol className={`grid gap-2 ${still ? "w-1/4 grid-cols-1 sm:w-1/8" : "grid-cols-4 sm:grid-cols-8"}`}>
        {frames.map((frame, i) => {
          const at = seconds.format(frame.timing / 1000);
          return (
            <li key={frame.timing} className="reveal flex flex-col gap-1" style={{ animationDelay: `${i * FRAME_DELAY_MS}ms` }}>
              {/* Data URIs checked in pagespeed.ts: next/image would add nothing for a few small JPEGs. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={frame.data} alt={fillText(WAIT_TEXTS.frameAlt, { seconds: at })} className="w-full rounded-md border border-edge-subtle" />
              <span className="font-mono text-xs text-ink-muted tabular-nums">{at} s</span>
            </li>
          );
        })}
      </ol>
    </figure>
  );
}

/**
 * Only the frames where the page changed: a frame identical to the one before says nothing new.
 * Identical means the same image bytes, as Lighthouse encodes a page that did not change.
 */
export function changedFrames(frames: Frame[]): Frame[] {
  return frames.filter((frame, i) => i === 0 || frame.data !== frames[i - 1].data);
}

/** Lines under a section's score that say where it comes from (decided in M5). */
function notesOf(section: Section, results: CheckResult[], pagespeed: PageSpeedSummary | undefined, pending: boolean): string[] {
  if (section === "accessibility") {
    if (pending) return [SCORE_TEXTS.accessibilityPending];
    if (pagespeed?.accessibility == null) return [];
    const html = sectionScore(results, "accessibility");
    return [
      "value" in html
        ? fillText(SCORE_TEXTS.accessibilityAverage, { lighthouse: String(pagespeed.accessibility), html: String(html.value) })
        : SCORE_TEXTS.accessibilityLighthouseOnly,
    ];
  }
  if (section !== "performance" || !pagespeed) return [];
  const data = { field: SCORE_TEXTS.fieldData, origin: SCORE_TEXTS.originFieldData, lab: SCORE_TEXTS.labData };
  return [...(pagespeed.performance !== null ? [SCORE_TEXTS.performanceLighthouse] : []), ...(pagespeed.data ? [data[pagespeed.data]] : [])];
}

const BAR_COLOR = { good: "bg-status-ok", improve: "bg-status-warn", critical: "bg-status-bad" } as const;

/** The number stays still; the bar under it fills once (docs/DESIGN.md, "Movimento"). */
function ScoreLine({ score, barDelayMs = 0, size = "section" }: { score: Score; barDelayMs?: number; size?: "total" | "section" }) {
  const total = size === "total";
  return (
    <div className={`flex flex-col gap-2 ${total ? "max-w-md" : "max-w-xs"}`}>
      <p className="flex flex-wrap items-baseline gap-x-3">
        <span className={`font-display font-extrabold tabular-nums ${total ? "text-7xl sm:text-8xl" : "text-4xl"}`}>{score.value}</span>
        <span className="sr-only"> su 100, </span>
        <span className={`font-display font-light ${total ? "text-3xl" : "text-xl"}`}>{VERDICT_LABELS[verdict(score.value)]}</span>
      </p>
      <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-surface-raised">
        <div
          className={`bar-fill h-full ${BAR_COLOR[verdict(score.value)]}`}
          style={{ transform: `scaleX(${score.value / 100})`, animationDelay: `${barDelayMs}ms` }}
        />
      </div>
    </div>
  );
}

function ReportSection({
  section,
  score,
  results,
  notes,
  frames,
}: {
  section: Section;
  score: Score | Unscored;
  results: CheckResult[];
  notes: string[];
  frames?: Frame[];
}) {
  // What needs work first, then what could not run; the checks that passed fold into one line.
  const order: Record<Outcome, number> = { problem: 0, warning: 1, unverified: 2, ok: 3 };
  const toFix = results.filter((r) => r.outcome !== "ok").sort((a, b) => order[a.outcome] - order[b.outcome]);
  const passed = results.filter((r) => r.outcome === "ok");
  return (
    <section aria-labelledby={`section-${section}`} className="flex scroll-mt-6 flex-col gap-3 pt-6">
      <h2 id={`section-${section}`} className="flex items-baseline gap-3 text-2xl font-semibold">
        <span aria-hidden="true" className="font-display text-3xl font-extralight text-ink-subtle tabular-nums">
          {CHAPTERS[section]}
        </span>
        {SECTION_LABELS[section]}
      </h2>
      {"value" in score ? (
        <>
          {frames && (
            <div className="mb-4">
              <Filmstrip frames={frames} />
            </div>
          )}
          <ScoreLine score={score} barDelayMs={frames ? changedFrames(frames).length * FRAME_DELAY_MS + 300 : 0} />
          {score.capped && <p className="max-w-text">{SCORE_TEXTS.capped}</p>}
          {score.partial && <p className="text-ink-muted">{SCORE_TEXTS.partial}</p>}
        </>
      ) : (
        <p>{fillText(SCORE_TEXTS.unavailable, { unverified: String(score.unverified), checks: String(score.checks) })}</p>
      )}
      {notes.map((note) => (
        <p key={note} className="max-w-text text-ink-muted">
          {note}
        </p>
      ))}
      {toFix.length > 0 && (
        <ul className="mt-2 flex flex-col">
          {toFix.map((result) => (
            <ResultItem key={anchorOf(result)} result={result} />
          ))}
        </ul>
      )}
      {passed.length > 0 && (
        <details className="group mt-2 border-t border-edge-subtle pt-4">
          <summary className="flex w-fit cursor-pointer items-center gap-2 font-medium text-status-ok">
            <span aria-hidden="true" className="inline-flex size-6 items-center justify-center rounded-full border border-current text-sm">
              ✓
            </span>
            {fillText(passed.length === 1 ? REPORT_TEXTS.passedOne : REPORT_TEXTS.passed, { count: String(passed.length) })}
            <span aria-hidden="true" className="text-ink-subtle transition-transform group-open:rotate-90">
              ›
            </span>
          </summary>
          <ul className="mt-2 flex flex-col">
            {passed.map((result) => (
              <ResultItem key={anchorOf(result)} result={result} />
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}

/** Up to 3 opportunities share one check id: each gets its own anchor from Lighthouse's audit id. */
function anchorOf(result: CheckResult): string {
  return result.id === "opportunity" ? `check-opportunity-${result.values?.audit}` : `check-${result.id}`;
}

function ResultItem({ result }: { result: CheckResult }) {
  const check: CheckDefinition = CHECKS[result.id];
  const style = OUTCOME_STYLE[result.outcome];
  const explanation = explanationOf(result);

  return (
    <li id={anchorOf(result)} className="grid scroll-mt-6 grid-cols-[1.5rem_1fr] gap-x-3 border-t border-edge-subtle py-4">
      <span
        aria-hidden="true"
        className={`mt-0.5 inline-flex size-6 items-center justify-center rounded-full border text-sm ${style.className}`}
      >
        {style.icon}
      </span>
      <div className="flex min-w-0 flex-col gap-1">
        <p className={`text-sm font-medium ${style.className}`}>
          {OUTCOME_LABELS[result.outcome]}
          {isRecommended(result) && <span className="font-normal text-ink-muted"> · {RECOMMENDED_LABEL}</span>}
        </p>
        <h3 className="font-medium">{headlineOf(result)}</h3>
        {explanation && <p className="text-ink-muted">{explanation}</p>}
        <details className="mt-1">
          <summary className="w-fit cursor-pointer rounded-md px-2 py-1 -ml-2 text-sm text-ink-subtle transition-colors hover:bg-surface-raised hover:text-ink">
            Dettagli tecnici
          </summary>
          <dl className="mt-2 flex flex-col gap-2 text-sm">
            <div>
              <dt className="font-medium">Valori letti</dt>
              <dd>
                <ul className="font-mono break-all text-ink-muted">
                  {result.found.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </dd>
            </div>
            <div>
              <dt className="font-medium">Atteso</dt>
              <dd className="text-ink-muted">{check.expected}</dd>
            </div>
            <div>
              <dt className="font-medium">Documentazione</dt>
              <dd>
                <a href={check.docs} className="text-ink-accent underline underline-offset-4">
                  <BreakableUrl url={check.docs} />
                </a>
              </dd>
            </div>
          </dl>
        </details>
      </div>
    </li>
  );
}
