import { describeVisitor, type Visitor } from "@/lib/checks/visitors";

import { settle, type Stay } from "./layout";

/** The house of a saved report. */
export const settleVisitors = (visitors: readonly Visitor[]): Stay =>
  settle(visitors.map((visitor) => ({ family: describeVisitor(visitor).family, arrival: visitor.arrival, bytes: visitor.bytes })));
