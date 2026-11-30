import { describe, expect, it, vi } from "vitest";

import { metadata } from "@/app/layout";

// next/font is a compile-time transform of Next: outside the build it has nothing to load.
vi.mock("next/font/local", () => ({ default: () => ({ variable: "" }) }));

describe("metadata", () => {
  it("gives the site a title and a description of the lengths its own checks ask for", () => {
    const title = (metadata.title as { default: string }).default;
    expect(title.length).toBeGreaterThanOrEqual(30);
    expect(title.length).toBeLessThanOrEqual(60);
    expect(String(metadata.description).length).toBeGreaterThanOrEqual(70);
    expect(String(metadata.description).length).toBeLessThanOrEqual(160);
  });

  it("has the base address and the Open Graph basics, and leaves the canonical to each page", () => {
    expect(String(metadata.metadataBase)).toBe("https://yusure.vercel.app/");
    expect(metadata.alternates).toBeUndefined();
    expect(metadata.openGraph).toMatchObject({ locale: "it_IT", siteName: "YuSure" });
  });
});
