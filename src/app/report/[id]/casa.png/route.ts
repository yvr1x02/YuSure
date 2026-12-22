import { settleVisitors } from "@/lib/house/guests";
import { encodePng } from "@/lib/house/png";
import { renderHouse } from "@/lib/house/render";
import { findComparison, findScan } from "@/lib/scans";

/**
 * The house of "Chi entra" as a still picture (M9): the report opens with it, and it needs no
 * JavaScript. Who came in never changes once saved, so browsers and Vercel's CDN keep it.
 */
export async function GET(_request: Request, { params }: RouteContext<"/report/[id]/casa.png">) {
  const saved = await findScan((await params).id);
  const visitors = saved?.pagespeed?.visitors;
  if (!visitors) return new Response(null, { status: 404 });
  const house = settleVisitors(visitors, (await findComparison(saved))?.visitors);
  return new Response(new Uint8Array(encodePng(renderHouse(house))), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable" },
  });
}
