"use client";

import { useEffect, useState, type ReactNode } from "react";

import { fillText, WAIT_TEXTS } from "@/lib/checks/catalog";

/**
 * Frame of the waiting screens (docs/DESIGN.md, "L'attesa"): the real seconds since `since` and a
 * pause button that stops the animations inside and the counter (WCAG 2.2.2).
 */
export function WaitingPanel({ since, children }: { since: number; children: ReactNode }) {
  const [paused, setPaused] = useState(false);
  const [now, setNow] = useState(since);

  useEffect(() => {
    if (paused) return;
    // Server and browser render `since` first (same markup); the real time follows right after.
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 1000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [paused]);

  const seconds = Math.max(0, Math.floor((now - since) / 1000));
  return (
    <div data-paused={paused} className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <p className="font-mono text-sm text-ink-muted tabular-nums">{fillText(WAIT_TEXTS.elapsed, { seconds: String(seconds) })}</p>
        <button
          type="button"
          aria-pressed={paused}
          onClick={() => setPaused((p) => !p)}
          className="min-h-10 rounded-lg border border-edge px-3 text-sm text-ink-muted hover:text-ink"
        >
          {paused ? WAIT_TEXTS.resume : WAIT_TEXTS.pause}
        </button>
      </div>
      {children}
    </div>
  );
}
