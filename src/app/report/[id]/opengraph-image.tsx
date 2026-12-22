import { ImageResponse } from "next/og";

import { countText } from "@/components/visitors";
import { HOUSE_TEXTS } from "@/lib/checks/catalog";
import { settleVisitors } from "@/lib/house/guests";
import { toDataUri } from "@/lib/house/png";
import { drawHouse } from "@/lib/house/render";
import { sky } from "@/lib/house/scene";
import { findScan } from "@/lib/scans";

// The preview of a report's link (M9): the house of that site, with who came in.
export const alt = "Il report di YuSure";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** The drawing at twice its size fills the preview exactly. */
const SCENE = { width: 600, height: 315, moon: { x: 262, y: 44 }, house: { x: 238, y: 34 } };

export default async function ReportImage({ params }: { params: Promise<{ id: string }> }) {
  const saved = await findScan((await params).id);
  const visitors = saved?.pagespeed?.visitors;
  const scene = sky(SCENE.width, SCENE.height, SCENE.moon);
  // Without the data no house: empty, it would say that nobody came in.
  if (visitors) drawHouse(scene, settleVisitors(visitors).figures, {}, SCENE.house.x, SCENE.house.y);
  const host = saved ? new URL(saved.report.url).hostname.replace(/^www\./, "") : undefined;

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", position: "relative", color: "#e8e8e6", fontFamily: "sans-serif" }}>
        <img src={toDataUri(scene)} alt="" width={size.width} height={size.height} style={{ position: "absolute", inset: 0, imageRendering: "pixelated" }} />
        <div style={{ display: "flex", flexDirection: "column", width: visitors ? 470 : 1100, padding: "56px 0 0 56px" }}>
          <div style={{ display: "flex", fontSize: 44, fontWeight: 800 }}>
            YuSure<span style={{ color: "#9d8ff0" }}>?</span>
          </div>
          <div style={{ display: "flex", marginTop: 72, fontSize: 38, color: "#b9b4d6" }}>{visitors ? HOUSE_TEXTS.previewTitle : "Il report di"}</div>
          {host && (
            <div style={{ display: "flex", fontSize: host.length > 14 ? 36 : 64, fontWeight: 800, lineHeight: 1.15, wordBreak: "break-all" }}>
              {host.length > 60 ? `${host.slice(0, 59)}…` : host}
            </div>
          )}
          {visitors && <div style={{ display: "flex", marginTop: 24, fontSize: 32, lineHeight: 1.35, color: "#d6d2e8" }}>{countText(visitors.length)}</div>}
        </div>
      </div>
    ),
    size,
  );
}
