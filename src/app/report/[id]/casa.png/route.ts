import { settleVisitors } from "@/lib/house/guests";
import { encodePng } from "@/lib/house/png";
import { renderHouse } from "@/lib/house/render";
import { findScan } from "@/lib/scans";

/**
 * The house of "Chi entra" as a still picture (M9): the report opens with it, and it needs no
 * JavaScript. Who came in never changes once saved, so browsers and Vercel's CDN keep it.
 */
export async function GET(_request: Request, { params }: RouteContext<"/report/[id]/casa.png">) {
  const visitors = (await findScan((await params).id))?.pagespeed?.visitors;
  if (!visitors) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(encodePng(renderHouse(settleVisitors(visitors).figures))), {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable" },
  });
}
