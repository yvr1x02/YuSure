import Link from "next/link";

import { DotField } from "@/components/dot-field";

/** The question mark of the name: its curve in the accent, its dot a lit dot of the background. */
function QuestionMark() {
  return (
    <svg aria-hidden="true" viewBox="0 0 10 16" className="ml-0.5 inline-block h-[0.8em] w-auto align-baseline text-fill-accent">
      <path d="M2 4.6a3 3 0 1 1 4.4 2.6C5.3 7.8 5 8.4 5 9.6v.6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="square" />
      <rect x="3.6" y="12.6" width="2.8" height="2.8" fill="currentColor" />
    </svg>
  );
}

export function SiteHeader() {
  return (
    <header className="mx-auto flex w-full max-w-page items-center justify-between px-4 py-6">
      {/* "YuSure?", read "You sure?": the question the tool asks. The mark only, never in running text (decided in M6). */}
      <Link href="/" aria-label="YuSure, pagina iniziale" className="font-display text-xl font-extrabold tracking-tight">
        YuSure<QuestionMark />
      </Link>
      <nav aria-label="Principale" className="flex flex-wrap items-center justify-end gap-x-5 gap-y-1">
        <DotField />
        <Link href="/come-funziona" className="font-medium underline-offset-4 hover:underline">
          Come funziona
        </Link>
      </nav>
    </header>
  );
}
