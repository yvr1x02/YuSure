import { randomBytes } from "node:crypto";

import { cacheKey, normalizedDomain } from "@/lib/cache-key";
import { CATALOG_VERSION } from "@/lib/checks/catalog";
import { compareScans, type Comparison } from "@/lib/checks/compare";
import type { PageOutline } from "@/lib/checks/outline";
import type { PageSpeedSummary } from "@/lib/checks/pagespeed";
import type { CheckResult } from "@/lib/checks/result";
import type { ScanReport } from "@/lib/checks/scan";
import { scoresOf, type Scores } from "@/lib/checks/score";
import { pool } from "@/lib/db";

/** 16 random bytes in base64url: the report's link, not guessable (ADR-0003). */
const REPORT_ID = /^[A-Za-z0-9_-]{22}$/;

/** running: PageSpeed has not answered yet; partial: it gave no usable measurement (ADR-0003). */
export type ScanStatus = "running" | "done" | "partial";

export type SavedScan = {
  id: string;
  report: ScanReport;
  scores: Scores;
  catalogVersion: number;
  status: ScanStatus;
  pagespeed?: PageSpeedSummary;
};

type ChecksColumn = {
  catalogVersion: number;
  readOverHttp?: string;
  errorStatus?: number;
  outline?: PageOutline;
  results: CheckResult[];
  pagespeed?: PageSpeedSummary;
};

/**
 * Longest a scan can run, PageSpeed included: the pages using the scan action export it as maxDuration (ADR-0003).
 * A report still "running" after this was interrupted and will never be completed.
 */
export const SCAN_MAX_DURATION_S = 120;

/**
 * A report of the same address from the last 24 hours and of today's catalog, if any (ADR-0003, "Cache di 24 ore").
 * Never a partial one (PageSpeed gave no measurement), nor one left "running" by an interrupted function.
 */
export async function findRecentScanId(address: URL): Promise<string | undefined> {
  const { rows } = await pool.query<{ id: string }>(
    `select id from scans
     where cache_key = $1 and created_at > now() - interval '24 hours' and (checks->>'catalogVersion')::int = $2
       and (status = 'done' or (status = 'running' and created_at > now() - make_interval(secs => $3)))
     order by created_at desc limit 1`,
    [cacheKey(address), CATALOG_VERSION, SCAN_MAX_DURATION_S],
  );
  return rows[0]?.id;
}

/** Saves the first phase of a scan, "running" until PageSpeed completes it, and returns the new report id. */
export async function saveScan(address: URL, report: ScanReport): Promise<string> {
  const id = randomBytes(16).toString("base64url");
  const checks: ChecksColumn = {
    catalogVersion: CATALOG_VERSION,
    readOverHttp: report.readOverHttp,
    errorStatus: report.errorStatus,
    outline: report.outline,
    results: report.results,
  };
  await pool.query(
    `insert into scans (id, cache_key, domain, url, created_at, status, checks, scores)
     values ($1, $2, $3, $4, $5, 'running', $6, $7)`,
    [id, cacheKey(address), normalizedDomain(address), report.url, report.scannedAt, checks, scoresOf(report.results)],
  );
  return id;
}

/** Adds PageSpeed's results to a report, once: a report no longer running is left as it is. */
export async function completeScan(
  id: string,
  results: CheckResult[],
  pagespeed: PageSpeedSummary,
  scores: Scores,
  status: Exclude<ScanStatus, "running">,
): Promise<void> {
  await pool.query(
    `update scans set checks = checks || jsonb_build_object('results', $2::jsonb, 'pagespeed', $3::jsonb), scores = $4, status = $5
     where id = $1 and status = 'running'`,
    [id, JSON.stringify(results), JSON.stringify(pagespeed), scores, status],
  );
}

type ScanRow = { id: string; url: string; created_at: Date; status: ScanStatus; checks: ChecksColumn; scores: Scores };

const toSavedScan = ({ id, url, created_at, status, checks, scores }: ScanRow): SavedScan => ({
  id,
  report: {
    url,
    scannedAt: created_at.toISOString(),
    ...(checks.readOverHttp && { readOverHttp: checks.readOverHttp }),
    ...(checks.errorStatus && { errorStatus: checks.errorStatus }),
    ...(checks.outline && { outline: checks.outline }),
    results: checks.results,
  },
  scores,
  catalogVersion: checks.catalogVersion,
  status,
  ...(checks.pagespeed && { pagespeed: checks.pagespeed }),
});

export async function findScan(id: string): Promise<SavedScan | undefined> {
  // Anything else cannot be a report: no query for it.
  if (!REPORT_ID.test(id)) return undefined;
  const { rows } = await pool.query<ScanRow>("select id, url, created_at, status, checks, scores from scans where id = $1", [id]);
  return rows[0] && toSavedScan(rows[0]);
}

/**
 * What changed in a finished report since the last complete scan of the same page (M10, ADR-0006).
 * The previous report's id never leaves this function: its link belongs to who made it.
 */
export async function findComparison(saved: SavedScan): Promise<Comparison | undefined> {
  if (saved.status === "running") return undefined;
  // Without the frames of the load: they are most of a report's size and nothing compares them.
  const { rows } = await pool.query<ScanRow>(
    `select previous.id, previous.url, previous.created_at, previous.status, previous.checks #- '{pagespeed,frames}' as checks, previous.scores
     from scans current
     join scans previous on previous.cache_key = current.cache_key and previous.created_at < current.created_at and previous.status = 'done'
     where current.id = $1
     order by previous.created_at desc limit 1`,
    [saved.id],
  );
  return rows[0] && compareScans(toSavedScan(rows[0]), saved);
}
