import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/site";

/**
 * Everything may be visited: reports are kept out of Google by their own noindex (decided in M3),
 * which Google only reads if it can visit them. The API has nothing for a search engine.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
