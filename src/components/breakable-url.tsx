import { Fragment } from "react";

/**
 * An address (or a line holding one) that wraps at its natural points: after the scheme, between
 * domain parts, path segments and query parameters (decided in M6). A segment longer than the line
 * still breaks where it must, rather than overflow.
 */
export function BreakableUrl({ url, className = "" }: { url: string; className?: string }) {
  const parts = url.split(/(?<=:\/\/|[./?&=\s])/);
  return (
    <span className={`[overflow-wrap:anywhere] ${className}`}>
      {parts.map((part, i) => (
        <Fragment key={i}>
          {i > 0 && <wbr />}
          {part}
        </Fragment>
      ))}
    </span>
  );
}
