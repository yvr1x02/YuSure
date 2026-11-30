import type { MetadataRoute } from "next";

import { SITE_URL } from "@/lib/site";

/** The public pages only: reports are personal links, never listed (decided in M3). */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE_URL}/`, changeFrequency: "monthly", priority: 1 },
    { url: `${SITE_URL}/come-funziona`, changeFrequency: "monthly", priority: 0.5 },
  ];
}
