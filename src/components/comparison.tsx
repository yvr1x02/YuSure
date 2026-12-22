import type { ReactNode } from "react";

import { COMPARISON_TEXTS, fillText, SECTION_LABELS } from "@/lib/checks/catalog";
import { hasChanges, type Change, type Comparison as Changes } from "@/lib/checks/compare";
import type { CheckResult } from "@/lib/checks/result";
import { headlineOf } from "@/lib/checks/texts";
import { describeVisitor } from "@/lib/checks/visitors";

const day = new Intl.DateTimeFormat("it-IT", { dateStyle: "long", timeZone: "Europe/Rome" });

/** "Dall'ultima volta" (M10): what changed since the previous scan of the same page. */
export function Comparison({ comparison, arrivedLabels }: { comparison: Changes; arrivedLabels: string[] }) {
  const { since, total, sections, better, worse, visitors } = comparison;
  const left = visitors?.left.map((visitor) => describeVisitor(visitor).label) ?? [];
  return (
    <section aria-labelledby="comparison-title" className="flex flex-col gap-4 rounded-2xl border border-edge-subtle p-5 sm:p-6">
      <div className="flex flex-col gap-1">
        <h2 id="comparison-title" className="text-xl font-semibold">
          {COMPARISON_TEXTS.title}
        </h2>
        <p className="max-w-text text-ink-muted">{fillText(hasChanges(comparison) ? COMPARISON_TEXTS.since : COMPARISON_TEXTS.nothing, { date: day.format(new Date(since)) })}</p>
      </div>

      {(total || sections.length > 0) && (
        <dl className="flex flex-wrap gap-x-8 gap-y-3">
          {total && <ScoreChange label={COMPARISON_TEXTS.total} {...total} />}
          {sections.map(({ section, ...change }) => (
            <ScoreChange key={section} label={SECTION_LABELS[section]} {...change} />
          ))}
        </dl>
      )}

      {better.length > 0 && (
        <Group title={COMPARISON_TEXTS.better} icon="↑" tone="text-status-ok">
          {better.map((result) => (
            <li key={result.id}>{headlineOf(result)}</li>
          ))}
        </Group>
      )}
      {worse.length > 0 && (
        <Group title={COMPARISON_TEXTS.worse} icon="↓" tone="text-status-bad">
          {worse.map((result) => (
            <li key={result.id}>
              <CheckLink result={result} />
            </li>
          ))}
        </Group>
      )}
      {arrivedLabels.length > 0 && <Names title={COMPARISON_TEXTS.arrived} names={arrivedLabels} />}
      {left.length > 0 && <Names title={COMPARISON_TEXTS.left} names={left} />}
      {(arrivedLabels.length > 0 || left.length > 0) && <p className="max-w-text text-sm text-ink-subtle">{COMPARISON_TEXTS.visitorsNote}</p>}
    </section>
  );
}

function ScoreChange({ label, before, after }: { label: string } & Change) {
  const up = after > before;
  return (
    <div className="flex flex-col">
      <dt className="text-sm text-ink-muted">{label}</dt>
      <dd className="flex items-baseline gap-2 tabular-nums">
        <span className="text-ink-muted">
          <span className="sr-only">{COMPARISON_TEXTS.before} </span>
          {before}
        </span>
        <span aria-hidden="true" className={up ? "text-status-ok" : "text-status-bad"}>
          {up ? "↗" : "↘"}
        </span>
        <span className="font-display text-2xl font-extrabold">
          <span className="sr-only">{COMPARISON_TEXTS.after} </span>
          {after}
        </span>
      </dd>
    </div>
  );
}

/** Icon and word, never colour alone (WCAG 1.4.1). */
function Group({ title, icon, tone, children }: { title: string; icon: string; tone: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <h3 className={`font-medium ${tone}`}>
        <span aria-hidden="true">{icon} </span>
        {title}
      </h3>
      <ul className="flex list-disc flex-col gap-1 pl-5">{children}</ul>
    </div>
  );
}

function CheckLink({ result }: { result: CheckResult }) {
  return (
    <a href={`#check-${result.id}`} className="underline-offset-4 hover:underline">
      {headlineOf(result)}
    </a>
  );
}

function Names({ title, names }: { title: string; names: string[] }) {
  return (
    <p className="max-w-text wrap-anywhere">
      <span className="font-medium">{title}</span> <span className="text-ink-muted">{names.join(", ")}.</span>
    </p>
  );
}
