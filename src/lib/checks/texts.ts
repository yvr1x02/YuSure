import { CHECKS, ERROR_MESSAGES, fillText, type CheckDefinition } from "./catalog";
import type { CheckResult } from "./result";

/** The catalog texts of one result: its variant's when it has one. Unverified results have none. */
export function textsOf(result: CheckResult) {
  const check: CheckDefinition = CHECKS[result.id];
  if (result.outcome === "unverified") return undefined;
  return (result.variant && check.variants?.[result.variant]) || check.texts[result.outcome];
}

export function headlineOf(result: CheckResult): string {
  const texts = textsOf(result);
  return texts ? fillText(texts.headline, result.values) : CHECKS[result.id].label;
}

export function explanationOf(result: CheckResult): string | undefined {
  const texts = textsOf(result);
  return texts ? fillText(texts.explanation, result.values) : result.reason && ERROR_MESSAGES[result.reason];
}
