import type { Comparison } from "@/lib/checks/compare";
import { describeVisitor, type Visitor } from "@/lib/checks/visitors";

import { settle, type Stay } from "./layout";

/** The house of a saved report, with who is new and who left since the previous one. */
export function settleVisitors(visitors: readonly Visitor[], changes?: Comparison["visitors"]): Stay {
  const arrived = new Set(changes?.arrived);
  return settle(
    visitors.map((visitor) => ({ family: describeVisitor(visitor).family, arrival: visitor.arrival, bytes: visitor.bytes, isNew: arrived.has(visitor.name) })),
    changes?.left.map((visitor) => describeVisitor(visitor).family),
  );
}
