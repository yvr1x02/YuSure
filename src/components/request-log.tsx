import { BreakableUrl } from "@/components/breakable-url";
import { fillText, WAIT_TEXTS } from "@/lib/checks/catalog";

// One line every 350 ms, as in a terminal; with reduced motion they are all there at once (globals.css).
const LINE_DELAY_MS = 350;

/** The address as the user typed it, read like the server does: without a scheme it is https. */
export function addressOf(typed: string): URL | undefined {
  const trimmed = typed.trim();
  if (!trimmed) return undefined;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`);
    return url.protocol === "https:" || url.protocol === "http:" ? url : undefined;
  } catch {
    return undefined;
  }
}

/** The requests YuSure always makes for a scan (ADR-0002), with the real address: what it asks, not "done". */
export function RequestLog({ address }: { address: URL }) {
  const path = address.pathname;
  const lines: [string, string][] = [
    [`GET https://${address.host}${path}`, WAIT_TEXTS.requests.page],
    [`GET http://${address.host}${path}`, WAIT_TEXTS.requests.http],
    [`TLS ${address.hostname}:443`, WAIT_TEXTS.requests.certificate],
    [`GET https://${address.host}/robots.txt`, WAIT_TEXTS.requests.robots],
    [`GET https://${address.host}/sitemap.xml`, WAIT_TEXTS.requests.sitemap],
  ];
  return (
    <div className="flex flex-col gap-2">
      <p className="font-medium">{fillText(WAIT_TEXTS.requestsTitle, { host: address.hostname })}</p>
      <ol className="flex flex-col gap-1.5 rounded-xl bg-surface-raised p-4 font-mono text-sm">
        {lines.map(([request, meaning], i) => (
          <li key={request} className="reveal flex flex-col sm:flex-row sm:gap-3" style={{ animationDelay: `${i * LINE_DELAY_MS}ms` }}>
            <BreakableUrl url={request} className="text-ink" />
            <span className="font-sans text-ink-muted">{meaning}</span>
          </li>
        ))}
      </ol>
    </div>
  );
}
