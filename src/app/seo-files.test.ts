import { describe, expect, it } from "vitest";

import robots from "./robots";
import sitemap from "./sitemap";

describe("robots.txt and sitemap of YuSure itself (M7)", () => {
  it("lets search engines visit the site, not the API, and points to the sitemap", () => {
    const { rules, sitemap: map } = robots();
    expect(rules).toEqual({ userAgent: "*", allow: "/", disallow: "/api/" });
    expect(map).toBe("https://yusure.vercel.app/sitemap.xml");
  });

  it("lists the public pages and no report", () => {
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toEqual(["https://yusure.vercel.app/", "https://yusure.vercel.app/come-funziona"]);
    expect(urls.some((url) => url.includes("/report/"))).toBe(false);
  });
});
