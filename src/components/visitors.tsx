import { COMPARISON_TEXTS, ERROR_MESSAGES, fillText, OUTCOME_LABELS, VISITOR_FAMILIES, VISITOR_TEXTS, type ReasonCode, type VisitorFamily } from "@/lib/checks/catalog";
import { VisitorsHouse, type Families } from "@/components/visitors-house";
import type { Comparison } from "@/lib/checks/compare";
import { describeVisitor, MAX_VISITORS, type Visitor } from "@/lib/checks/visitors";
import { person, STANDING } from "@/lib/house/people";
import { toDataUri } from "@/lib/house/png";

const decimal = new Intl.NumberFormat("it-IT", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const seconds = (ms: number) => `${decimal.format(ms / 1000)} s`;
const weight = (bytes: number) => (bytes < 1_000_000 ? `${Math.max(1, Math.round(bytes / 1000))} kB` : `${decimal.format(bytes / 1_000_000)} MB`);

/**
 * "Chi entra" (M9): the services of other companies the page called, in order of arrival.
 * No chapter number: those belong to the sections with a score.
 */
export function Visitors({
  visitors,
  pending,
  failure,
  houseSrc,
  changes,
}: {
  visitors?: Visitor[];
  pending: boolean;
  failure?: ReasonCode;
  /** The picture of the house, made for this report (casa.png). */
  houseSrc?: string;
  /** Since the previous scan (M10). */
  changes?: Comparison["visitors"];
}) {
  if (!visitors && !pending && !failure) return null;
  return (
    <section aria-labelledby="section-visitors" className="flex scroll-mt-6 flex-col gap-3 pt-6">
      <h2 id="section-visitors" className="text-2xl font-semibold">
        {VISITOR_TEXTS.title}
      </h2>
      <p className="max-w-text text-ink-muted">{VISITOR_TEXTS.intro}</p>
      {visitors ? (
        <VisitorList visitors={visitors} houseSrc={houseSrc} changes={changes} />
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

/** How many came in, in words: also in the preview of the report's link. */
export function countText(length: number): string {
  if (length === 0) return VISITOR_TEXTS.nobody;
  const text = length === 1 ? VISITOR_TEXTS.countOne : length === MAX_VISITORS ? VISITOR_TEXTS.countCapped : VISITOR_TEXTS.count;
  return fillText(text, { count: String(length) });
}

function VisitorList({ visitors, houseSrc, changes }: { visitors: Visitor[]; houseSrc?: string; changes?: Comparison["visitors"] }) {
  const { length } = visitors;
  const arrived = new Set(changes?.arrived);
  const described = visitors.map((visitor) => ({ visitor, isNew: arrived.has(visitor.name), ...describeVisitor(visitor) }));
  const families: Families = Object.fromEntries(
    described.map(({ family }) => {
      const { label, does } = VISITOR_FAMILIES[family];
      return [family, { label, does, portrait: toDataUri(person(family, STANDING).pixels) }];
    }),
  );
  return (
    <>
      <p className="max-w-text font-medium">{countText(length)}</p>
      {visitors.some(({ arrival }) => arrival === null) && <p className="max-w-text text-ink-muted">{VISITOR_TEXTS.noTimes}</p>}
      {houseSrc && (
        <VisitorsHouse
          src={houseSrc}
          guests={described.map(({ visitor: { arrival, bytes }, label, family, isNew }) => ({ label, family, arrival, bytes, isNew }))}
          left={changes?.left.map((visitor) => describeVisitor(visitor).family) ?? []}
          families={families}
        />
      )}
      {length > 0 && (
        <ol className="mt-2 flex flex-col border-b border-edge-subtle">
          {described.map(({ visitor, label, family, isNew }, index) => (
            <VisitorItem
              key={`${index}-${visitor.name}`}
              visitor={visitor}
              label={label}
              family={family}
              isNew={isNew}
              portrait={families[family]!.portrait}
              position={index + 1}
            />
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
function VisitorItem({
  visitor,
  label,
  family,
  isNew,
  portrait,
  position,
}: {
  visitor: Visitor;
  label: string;
  family: VisitorFamily;
  isNew: boolean;
  portrait: string;
  position: number;
}) {
  const texts = VISITOR_FAMILIES[family];
  return (
    <li id={`visitor-${position}`} className="scroll-mt-6 border-t border-edge-subtle">
      <details className="group">
        <summary className="grid cursor-pointer grid-cols-[1.75rem_1.5rem_minmax(0,1fr)_auto_auto] items-center gap-x-3 rounded-md py-2 transition-colors hover:bg-surface-raised">
          <span aria-hidden="true" className="text-right text-ink-subtle tabular-nums">
            {position}
          </span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={portrait} alt="" className="pixelated h-8 w-6 object-contain" />
          <span className="flex flex-wrap items-baseline gap-x-3">
            <span className="font-medium wrap-anywhere">{label}</span>
            <span className="text-sm text-ink-muted">{texts.label}</span>
            {isNew && <span className="rounded-md border border-edge px-2 text-xs">{COMPARISON_TEXTS.isNew}</span>}
          </span>
          {visitor.arrival !== null && (
            <span className="font-mono text-sm text-ink-muted tabular-nums">
              <span className="sr-only">{VISITOR_TEXTS.arrival}: </span>
              {seconds(visitor.arrival)}
            </span>
          )}
          <span aria-hidden="true" className="col-start-5 pr-2 text-ink-subtle transition-transform group-open:rotate-90">
            ›
          </span>
        </summary>
        <div className="flex max-w-text flex-col gap-2 pt-2 pr-2 pb-5 pl-19">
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
