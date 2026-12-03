"use client";

import { useState } from "react";

import { FIX_HELP_TEXTS } from "@/lib/checks/catalog";
import type { FixHelp as Texts } from "@/lib/checks/fix-guide";

const BUTTON =
  "min-h-12 w-fit rounded-lg border border-edge px-4 text-left text-sm font-medium transition-colors duration-(--duration-unhover) ease-state hover:border-ink-muted hover:duration-(--duration-hover) active:translate-y-px active:duration-0";

/** The report's own address: the first {link} of a text, which comes before anything read from the site. */
function withLink(text: string): string {
  const link = window.location.href.split("#")[0];
  return text.replace("{link}", link);
}

/** "Aiuto per sistemare" (M8): copy or download the instructions, copy the AI prompt. */
export function FixHelp({ guide, prompt, fileName }: Texts) {
  const [message, setMessage] = useState("");

  async function copy(text: string, done: string) {
    try {
      await navigator.clipboard.writeText(withLink(text));
      setMessage(done);
    } catch {
      setMessage(FIX_HELP_TEXTS.copyFailed);
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([withLink(guide)], { type: "text/plain;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="flex flex-col gap-3 border-t border-edge-subtle pt-4">
      <p className="text-sm text-ink-muted">{FIX_HELP_TEXTS.intro}</p>
      <div className="flex flex-wrap gap-3">
        <button type="button" className={BUTTON} onClick={() => copy(guide, FIX_HELP_TEXTS.copiedGuide)}>
          {FIX_HELP_TEXTS.copyGuide}
        </button>
        <button type="button" className={BUTTON} onClick={download}>
          {FIX_HELP_TEXTS.downloadGuide}
        </button>
        <button type="button" className={BUTTON} onClick={() => copy(prompt, FIX_HELP_TEXTS.copiedPrompt)}>
          {FIX_HELP_TEXTS.copyPrompt}
        </button>
      </div>
      <p className="text-xs text-ink-subtle">{FIX_HELP_TEXTS.promptNote}</p>
      <p role="status" className="min-h-5 text-sm text-ink-muted">
        {message}
      </p>
    </div>
  );
}
