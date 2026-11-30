import Link from "next/link";

import { ScanForm } from "@/components/scan-form";
import { ERROR_MESSAGES } from "@/lib/checks/catalog";
import { isScanEnabled } from "@/lib/scan-enabled";

// The scan action, PageSpeed included, runs within this (ADR-0003): a literal, as Next.js requires; = SCAN_MAX_DURATION_S.
export const maxDuration = 120;

export default function Home() {
  return (
    <div className="flex flex-col gap-10 pt-12 sm:pt-20">
      <div className="flex flex-col gap-4">
        <h1 className="font-display text-4xl font-light tracking-tight sm:text-5xl">
          Il tuo sito è in buona salute?
        </h1>
        <p className="max-w-text text-lg text-ink-muted">
          YuSure controlla sicurezza, velocità, visibilità su Google e accessibilità di un sito e
          ti spiega i risultati in parole semplici. Legge solo ciò che il sito mostra a tutti: non
          forza nulla.{" "}
          <Link href="/come-funziona" className="text-ink-accent underline underline-offset-4">
            Come funziona
          </Link>
        </p>
      </div>
      {isScanEnabled() ? <ScanForm /> : <p className="text-lg font-medium">{ERROR_MESSAGES.scan_disabled}</p>}
    </div>
  );
}
