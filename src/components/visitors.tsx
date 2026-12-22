import { ERROR_MESSAGES, fillText, OUTCOME_LABELS, VISITOR_FAMILIES, VISITOR_TEXTS, type ReasonCode } from "@/lib/checks/catalog";
import { describeVisitor, MAX_VISITORS, type Visitor } from "@/lib/checks/visitors";

const decimal = new Intl.NumberFormat("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const seconds = (ms: number) => `${decimal.format(ms / 1000)} s`;
const weight = (bytes: number) => (bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} kB` : `${decimal.format(bytes / 1_000_000)} MB`);

/**
 * "Chi entra" (M9): the services of other companies the page called, in order of arrival.
 * No chapter number: those belong to the sections with a score.
 */
export function Visitors({ visitors, pending, failure }: { visitors?: Visitor[]; pending: boolean; failure?: ReasonCode }) {
  if (!visitors && !pending && !failure) return null;
  return (
    <section aria-labelledby="section-visitors" className="flex scroll-mt-6 flex-col gap-3 pt-6">
      <h2 id="section-visitors" className="text-2xl font-semibold">
        {VISITOR_TEXTS.title}
      </h2>
      <p className="max-w-text text-ink-muted">{VISITOR_TEXTS.intro}</p>
      {visitors ? (
        <VisitorList visitors={visitors} />
      ) : pending ? (
        <p>{VISITOR_TEXTS.pending}</p>
      ) : (
        <p className="max-w-text">
          <span className="font-medium text-status-unknown">{OUTCOME_LABELS.unverified}.</span> {VISITOR_TEXTS.unverified}{" "}
          {failure && ERROR_MESSAGES[failure]}
        </p>
      )}
    </section>
  );
}

function VisitorList({ visitors }: { visitors: Visitor[] }) {
  const { length } = visitors;
  const count = length === 1 ? VISITOR_TEXTS.countOne : length === MAX_VISITORS ? VISITOR_TEXTS.countCapped : VISITOR_TEXTS.count;
  return (
    <>
      <p className="max-w-text font-medium">{length === 0 ? VISITOR_TEXTS.nobody : fillText(count, { count: String(length) })}</p>
      {visitors.some(({ arrival }) => arrival === null) && <p className="max-w-text text-ink-muted">{VISITOR_TEXTS.noTimes}</p>}
      {length > 0 && (
        <ol className="mt-2 flex flex-col border-b border-edge-subtle">
          {visitors.map((visitor, index) => (
            <VisitorItem key={`${index}-${visitor.name}`} visitor={visitor} position={index + 1} />
          ))}
        </ol>
      )}
      <details className="mt-2 max-w-text">
        <summary className="w-fit cursor-pointer rounded-md py-1 text-sm text-ink-subtle transition-colors hover:text-ink">
          {VISITOR_TEXTS.limitsTitle}
        </summary>
        <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-sm text-ink-muted">
          {VISITOR_TEXTS.limits.map((limit) => (
            <li key={limit}>{limit}</li>
          ))}
        </ul>
      </details>
    </>
  );
}

/** One line per service; its card opens in a native disclosure, so it works without JavaScript. */
function VisitorItem({ visitor, position }: { visitor: Visitor; position: number }) {
  const { label, family } = describeVisitor(visitor);
  const texts = VISITOR_FAMILIES[family];
  return (
    <li className="border-t border-edge-subtle">
      <details className="group">
        <summary className="grid cursor-pointer grid-cols-[1.75rem_minmax(0,1fr)_auto_auto] items-baseline gap-x-3 rounded-md py-3 transition-colors hover:bg-surface-raised">
          <span aria-hidden="true" className="text-right text-ink-subtle tabular-nums">
            {position}
          </span>
          <span className="flex flex-wrap items-baseline gap-x-3">
            <span className="font-medium wrap-anywhere">{label}</span>
            <span className="text-sm text-ink-muted">{texts.label}</span>
          </span>
          {visitor.arrival !== null && (
            <span className="font-mono text-sm text-ink-muted tabular-nums">
              <span className="sr-only">{VISITOR_TEXTS.arrival}: </span>
              {seconds(visitor.arrival)}
            </span>
          )}
          <span aria-hidden="true" className="col-start-4 pr-2 text-ink-subtle transition-transform group-open:rotate-90">
            ›
          </span>
        </summary>
        <div className="flex max-w-text flex-col gap-2 pt-2 pr-2 pb-5 pl-10">
          <p>{texts.does}</p>
          <p className="text-ink-muted">{VISITOR_TEXTS.receives}</p>
          <p>
            <span className="text-ink-muted">{VISITOR_TEXTS.ask}</span> {texts.ask}
          </p>
          <dl className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm">
            {visitor.bytes !== null && (
              <>
                <dt className="text-ink-muted">{VISITOR_TEXTS.weight}</dt>
                <dd className="font-mono">{weight(visitor.bytes)}</dd>
              </>
            )}
            <dt className="text-ink-muted">{VISITOR_TEXTS.hosts}</dt>
            <dd className="font-mono break-all">
              {visitor.hosts.map((host) => (
                <span key={host} className="block">
                  {host}
                </span>
              ))}
            </dd>
          </dl>
        </div>
      </details>
    </li>
  );
}
