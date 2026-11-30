import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SCAN_MAX_DURATION_S } from "@/lib/scans";

import Home, { maxDuration } from "./page";
import { maxDuration as reportMaxDuration } from "./report/[id]/page";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("Home", () => {
  it("shows the under-construction line and no form while scans are off", () => {
    vi.stubEnv("SCAN_ENABLED", "");
    const html = renderToStaticMarkup(createElement(Home));
    expect(html).toContain("YuSure è in costruzione: le scansioni arrivano a breve.");
    expect(html).not.toContain("<form");
  });

  it("shows the form when scans are on", () => {
    vi.stubEnv("SCAN_ENABLED", "true");
    const html = renderToStaticMarkup(createElement(Home));
    expect(html).toContain("<form");
    expect(html).not.toContain("in costruzione");
  });
});

describe("structured data", () => {
  it("describes YuSure as a free web application, in a JSON-LD block", () => {
    vi.stubEnv("SCAN_ENABLED", "true");
    const html = renderToStaticMarkup(createElement(Home));
    const json = html.match(/<script type="application\/ld\+json">(.*?)<\/script>/)?.[1];
    expect(JSON.parse(json!)).toMatchObject({ "@type": "WebApplication", name: "YuSure", url: "https://yusure.vercel.app" });
  });
});

describe("maxDuration", () => {
  it("is the longest a scan can last, on both pages that run the scan action", () => {
    expect(maxDuration).toBe(SCAN_MAX_DURATION_S);
    expect(reportMaxDuration).toBe(SCAN_MAX_DURATION_S);
  });
});
