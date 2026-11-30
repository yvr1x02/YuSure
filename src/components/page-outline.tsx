import { fillText, WAIT_TEXTS } from "@/lib/checks/catalog";
import type { PageOutline } from "@/lib/checks/outline";
import { BreakableUrl } from "@/components/breakable-url";

// Image blocks drawn one per image, up to this many: the rest is in the count line.
const IMAGE_BLOCKS = 12;
const HEADING_SIZE = { 1: "text-lg font-semibold", 2: "text-base font-medium", 3: "text-sm font-medium" } as const;

/**
 * The scanned page as the first phase read it (docs/DESIGN.md, "L'attesa"): only the saved outline,
 * so every word and every block on screen is something the page really has.
 */
export function PageSkeleton({ outline }: { outline: PageOutline }) {
  const counts = outline.counts;
  return (
    <figure className="flex flex-col overflow-hidden rounded-xl border border-edge-subtle bg-surface-raised">
      <figcaption className="sr-only">{WAIT_TEXTS.pageTitle}</figcaption>
      <div className="flex flex-col gap-1 border-b border-edge-subtle px-4 py-3">
        {outline.title && <p className="truncate text-sm text-ink">{outline.title}</p>}
        <p className="font-mono text-xs text-ink-muted">
          <BreakableUrl url={outline.url} />
        </p>
      </div>
      <div className="flex flex-col gap-3 p-4">
        {outline.clientRendered && <p className="text-ink-muted">{WAIT_TEXTS.pageEmpty}</p>}
        {outline.headings?.map((heading, i) => (
          <p key={i} className={`${HEADING_SIZE[heading.level]} text-ink`} style={{ paddingLeft: `${(heading.level - 1) * 0.75}rem` }}>
            {heading.text}
          </p>
        ))}
        {counts && counts.images > 0 && (
          <div aria-hidden="true" className="grid grid-cols-4 gap-2 sm:grid-cols-6">
            {Array.from({ length: Math.min(counts.images, IMAGE_BLOCKS) }, (_, i) => (
              <span key={i} className="pulse-slow aspect-[4/3] rounded-md bg-edge-subtle" style={{ animationDelay: `${i * 150}ms` }} />
            ))}
          </div>
        )}
        {counts && (
          <p className="font-mono text-xs text-ink-muted">
            {fillText(WAIT_TEXTS.counts, {
              images: String(counts.images),
              links: String(counts.links),
              buttons: String(counts.buttons),
              fields: String(counts.fields),
              scripts: String(counts.scripts),
            })}
          </p>
        )}
        <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 font-mono text-xs text-ink-muted">
          <dt>HTTP</dt>
          <dd className="text-ink">{outline.status}</dd>
          {Object.entries({
            "Content-Type": outline.headers.contentType,
            "Content-Encoding": outline.headers.contentEncoding,
            "Cache-Control": outline.headers.cacheControl,
            Server: outline.headers.server,
          }).flatMap(([name, value]) =>
            value
              ? [
                  <dt key={`${name}-name`}>{name}</dt>,
                  <dd key={`${name}-value`} className="break-all text-ink">
                    {value}
                  </dd>,
                ]
              : [],
          )}
        </dl>
      </div>
    </figure>
  );
}
