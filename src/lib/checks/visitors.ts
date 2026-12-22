import { VISITOR_CATEGORIES, VISITOR_NAMES, type VisitorFamily } from "./catalog";

/*
 * "Chi entra" (M9, ADR-0005): the services of other companies the page called while Google opened
 * it, read from the PageSpeed answer YuSure already has. No request of its own, no outcome, no score.
 */

/** A service of another company, as saved with the report. */
export type Visitor = {
  /** Lighthouse's name for it; the domain when Lighthouse does not know it. */
  name: string;
  /** Lighthouse's category, raw: the family comes from the catalog when the report is shown (ADR-0003). */
  category: string | null;
  /** Host names only: paths and query strings can carry identifiers. */
  hosts: string[];
  /** Milliseconds from the start of the load to its first request; null without request times. */
  arrival: number | null;
  /** Bytes downloaded from it. */
  bytes: number | null;
};

// Untrusted JSON: every field is checked before use.
export type LighthouseEntity = { name?: unknown; category?: unknown; isFirstParty?: unknown; origins?: unknown };
type Items = { details?: { items?: unknown } };
export type VisitorAudits = { "third-parties-insight"?: Items; "network-requests"?: Items };

export const MAX_VISITORS = 40;
const MAX_HOSTS = 5;
const MAX_NAME_LENGTH = 80;
// Some services make up a host for every visit (seen on ansa.it, 2026-12-22: 37 characters): it may identify the visit.
const GENERATED_LABEL = /^[a-z0-9]{24,}$/;

const isAmount = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value) && value >= 0;
const itemsOf = (audit: Items | undefined): Record<string, unknown>[] | undefined => {
  const items = audit?.details?.items;
  return Array.isArray(items) ? items.filter((item) => typeof item === "object" && item !== null) : undefined;
};

/** The host of an http(s) address, generated labels replaced by "*"; undefined for data:, extensions and the like. */
function hostOf(address: unknown): string | undefined {
  const url = typeof address === "string" ? URL.parse(address) : null;
  if (!url || !/^https?:$/.test(url.protocol)) return undefined;
  const labels = url.hostname.split(".");
  const generated = labels.findLastIndex((label, i) => i < labels.length - 2 && GENERATED_LABEL.test(label));
  return generated === -1 ? url.hostname : ["*", ...labels.slice(generated + 1)].join(".");
}

/** In order of arrival; [] when nobody came in, undefined when Lighthouse did not say who the page called. */
export function visitorsOf(entities: unknown, audits: VisitorAudits): Visitor[] | undefined {
  if (!Array.isArray(entities) || entities.length === 0) return undefined;
  const sizes = itemsOf(audits["third-parties-insight"]) ?? [];
  const requests = (itemsOf(audits["network-requests"]) ?? []).filter((request) => hostOf(request.url));

  return (entities as (LighthouseEntity | null)[])
    .flatMap((entity): Visitor[] => {
      if (typeof entity?.name !== "string" || entity.isFirstParty === true) return [];
      const { name, category, origins } = entity;
      const hosts = new Set((Array.isArray(origins) ? origins : []).flatMap((origin) => hostOf(origin) ?? []));
      if (hosts.size === 0) return [];
      const own = requests.filter((request) => request.entity === name);
      const times = own.map((request) => request.networkRequestTime).filter(isAmount);
      const weights = own.map((request) => request.transferSize).filter(isAmount);
      const size = sizes.find((item) => item.entity === name)?.transferSize;
      return [
        {
          name: name.slice(0, MAX_NAME_LENGTH),
          category: typeof category === "string" && category ? category.slice(0, MAX_NAME_LENGTH) : null,
          hosts: [...hosts].slice(0, MAX_HOSTS),
          arrival: times.length > 0 ? Math.round(Math.min(...times)) : null,
          bytes: isAmount(size) ? size : weights.length > 0 ? weights.reduce((sum, weight) => sum + weight, 0) : null,
        },
      ];
    })
    .sort((a, b) => (a.arrival ?? Infinity) - (b.arrival ?? Infinity) || a.name.localeCompare(b.name, "it"))
    .slice(0, MAX_VISITORS);
}

/** The name to show and the family, which chooses the texts: YuSure's own list first, then Lighthouse's category. */
export function describeVisitor({ name, category }: Visitor): { label: string; family: VisitorFamily } {
  const known = Object.hasOwn(VISITOR_NAMES, name) ? VISITOR_NAMES[name] : undefined;
  const byCategory = category !== null && Object.hasOwn(VISITOR_CATEGORIES, category) ? VISITOR_CATEGORIES[category] : "unknown";
  return { label: known?.label ?? name, family: known?.family ?? byCategory };
}
