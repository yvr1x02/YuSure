import { afterEach, describe, expect, it, vi } from "vitest";

import labOnly from "@/lib/checks/pagespeed-fixtures/anime-tracker-lab.json";
import type { ScanReport } from "@/lib/checks/scan";
import { completeScan } from "@/lib/scans";

import { completeWithPageSpeed, runPageSpeed } from "./pagespeed";

// No network and no database: fetch is a stub, the query is replaced.
vi.mock("@/lib/scans", () => ({ completeScan: vi.fn() }));

const KEY = "chiave-di-prova";
const page = new URL("https://esempio.it/menu");
const answer = (status: number, body: unknown = {}) => vi.fn(async () => Response.json(body, { status }));

afterEach(() => {
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

describe("runPageSpeed", () => {
  it("asks for mobile, performance and accessibility in Italian, with the key in a header only", async () => {
    const fetch = answer(200, labOnly);
    const outcome = await runPageSpeed(page, { apiKey: KEY, fetch });
    expect(outcome).toEqual({ ok: true, response: labOnly });

    const [url, init] = fetch.mock.calls[0] as unknown as [string, RequestInit];
    const requested = new URL(url);
    expect(requested.origin + requested.pathname).toBe("https://pagespeedonline.googleapis.com/pagespeedonline/v5/runPagespeed");
    expect(requested.searchParams.get("url")).toBe("https://esempio.it/menu");
    expect(requested.searchParams.get("strategy")).toBe("mobile");
    expect(requested.searchParams.get("locale")).toBe("it");
    expect(requested.searchParams.getAll("category")).toEqual(["PERFORMANCE", "ACCESSIBILITY"]);
    expect(url).not.toContain(KEY);
    expect(init.headers).toEqual({ "X-goog-api-key": KEY });
  });

  it("does not call Google without a key", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetch = answer(200);
    expect(await runPageSpeed(page, { apiKey: undefined, fetch })).toMatchObject({ ok: false, reason: "pagespeed_unavailable" });
    expect(fetch).not.toHaveBeenCalled();
  });

  it.each([
    [429, "pagespeed_rate_limited"],
    [400, "pagespeed_failed"],
    [500, "pagespeed_unavailable"],
    [403, "pagespeed_unavailable"],
  ] as const)("turns a %i into %s", async (status, reason) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await runPageSpeed(page, { apiKey: KEY, fetch: answer(status) })).toEqual({
      ok: false,
      reason,
      detail: `PageSpeed: ${status}`,
    });
  });

  it("gives up after the timeout", async () => {
    const fetch = vi.fn(
      (_url: string, init?: RequestInit) =>
        new Promise<Response>((_, reject) => init?.signal?.addEventListener("abort", () => reject(init.signal?.reason))),
    );
    expect(await runPageSpeed(page, { apiKey: KEY, fetch: fetch as typeof globalThis.fetch, timeoutMs: 10 })).toEqual({
      ok: false,
      reason: "pagespeed_timeout",
      detail: "PageSpeed: nessuna risposta in 0.01 s",
    });
  });

  it("reports a network failure as unavailable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const fetch = vi.fn(async () => {
      throw new TypeError("fetch failed");
    });
    expect(await runPageSpeed(page, { apiKey: KEY, fetch })).toMatchObject({ ok: false, reason: "pagespeed_unavailable" });
  });
});

describe("completeWithPageSpeed", () => {
  const report: ScanReport = {
    url: "https://esempio.it/menu",
    scannedAt: "2026-11-30T10:00:00.000Z",
    results: [{ id: "imageAlt", outcome: "ok", found: ["0 su 4"] }],
  };

  it("adds PageSpeed's results and scores and marks the report done", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    await completeWithPageSpeed("idDiProva", report, { apiKey: KEY, fetch: answer(200, labOnly) });
    expect(info).toHaveBeenCalledWith(expect.stringMatching(/^\[pagespeed\] done in \d+\.\d s$/));
    const [id, results, summary, scores, status] = vi.mocked(completeScan).mock.calls[0];
    expect(id).toBe("idDiProva");
    // An HTML check Lighthouse repeated on the finished page takes its outcome, and says so (M7).
    expect(results[0]).toMatchObject({ id: report.results[0].id, outcome: "ok" });
    expect(results[0].found[0]).toMatch(/^Lighthouse, sulla pagina finita/);
    expect(results.map((r) => r.id)).toContain("lcp");
    expect(summary).toEqual({ performance: 91, accessibility: 100, data: "lab" });
    expect(scores.performance).toEqual({ value: 91, partial: false });
    // Mean of Lighthouse (100) and the HTML checks (100).
    expect(scores.accessibility).toEqual({ value: 100, partial: false });
    expect(status).toBe("done");
  });

  it("measures the http version when that is what the first phase could read", async () => {
    const fetch = answer(200, labOnly);
    await completeWithPageSpeed("idDiProva", { ...report, readOverHttp: "http://esempio.it/menu" }, { apiKey: KEY, fetch });
    const [url] = fetch.mock.calls[0] as unknown as [string];
    expect(new URL(url).searchParams.get("url")).toBe("http://esempio.it/menu");
  });

  it("saves a failure as non verificato, partial", async () => {
    const info = vi.spyOn(console, "info").mockImplementation(() => {});
    await completeWithPageSpeed("idDiProva", report, { apiKey: KEY, fetch: answer(429) });
    expect(info).toHaveBeenCalledWith(expect.stringMatching(/^\[pagespeed\] partial \(pagespeed_rate_limited\) in \d+\.\d s$/));
    const [, results, summary, scores, status] = vi.mocked(completeScan).mock.calls[0];
    expect(results.filter((r) => r.reason === "pagespeed_rate_limited")).toHaveLength(5);
    expect(summary).toEqual({ performance: null, accessibility: null });
    expect(scores.performance).toEqual({ unverified: 3, checks: 3 });
    expect(status).toBe("partial");
  });

  it("never throws, even when the report cannot be saved", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    vi.mocked(completeScan).mockRejectedValue(new Error("database down"));
    await expect(completeWithPageSpeed("idDiProva", report, { apiKey: KEY, fetch: answer(200, labOnly) })).resolves.toBeUndefined();
    expect(error).toHaveBeenCalledWith("[pagespeed] could not complete the report:", expect.any(Error));
  });
});
