import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";

import { CopyLinkButton } from "@/components/copy-link-button";
import { ArrivalWave } from "@/components/dot-field";
import { RefreshWhilePending } from "@/components/refresh-while-pending";
import { RescanForm } from "@/components/rescan-form";
import { ScanReport } from "@/components/scan-report";
import { fillText, REPORT_TEXTS } from "@/lib/checks/catalog";
import { HOUSE_VERSION } from "@/lib/house/layout";
import { reportView } from "@/lib/report-view";
import { findComparison, findScan } from "@/lib/scans";

// Reports are shared by link, never indexed (decided in M3); next.config.ts also sends X-Robots-Tag.
export const metadata: Metadata = {
  title: "Report",
  robots: { index: false, follow: false },
};

// "Rifai la scansione" runs the scan action here too (ADR-0003): a literal, as Next.js requires; = SCAN_MAX_DURATION_S.
export const maxDuration = 120;

const dateFormat = new Intl.DateTimeFormat("it-IT", { dateStyle: "long", timeStyle: "short", timeZone: "Europe/Rome" });

export default function ReportPage({ params }: PageProps<"/report/[id]">) {
  return (
    <div className="pt-12 sm:pt-20">
      {/* Read from the database at every request: never in a Next.js cache (ADR-0004). */}
      <Suspense fallback={<p className="text-lg">{REPORT_TEXTS.loading}</p>}>
        <Report params={params} />
      </Suspense>
    </div>
  );
}

async function Report({ params }: Pick<PageProps<"/report/[id]">, "params">) {
  const { saved, pendingUntil, rescanFrom, comparison } = await loadReport((await params).id);
  const actions = (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:gap-6">
      <CopyLinkButton />
      {rescanFrom ? (
        <p className="max-w-text text-ink-muted">{fillText(REPORT_TEXTS.rescanLater, { date: dateFormat.format(rescanFrom) })}</p>
      ) : (
        <RescanForm address={saved.report.url} comparable={saved.status === "done"} />
      )}
    </div>
  );
  return (
    <>
      <ScanReport
        report={saved.report}
        scores={saved.scores}
        catalogVersion={saved.catalogVersion}
        pagespeed={saved.pagespeed}
        pending={pendingUntil !== undefined}
        actions={actions}
        comparison={comparison}
        houseSrc={`/report/${saved.id}/casa.png?v=${HOUSE_VERSION}`}
      />
      {pendingUntil ? <RefreshWhilePending until={pendingUntil.toISOString()} /> : <ArrivalWave />}
    </>
  );
}

/** The report as it stands now: waiting for PageSpeed, interrupted or complete (ADR-0003). */
async function loadReport(id: string) {
  await connection();
  const saved = await findScan(id);
  if (!saved) notFound();
  const view = reportView(saved, Date.now());
  return { ...view, comparison: await findComparison(view.saved) };
}
