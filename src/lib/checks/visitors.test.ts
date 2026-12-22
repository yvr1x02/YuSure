import { describe, expect, it } from "vitest";

import { VISITOR_CATEGORIES, VISITOR_FAMILIES, VISITOR_NAMES } from "./catalog";
import ansa from "./pagespeed-fixtures/visitors-ansa.json";
import osteria from "./pagespeed-fixtures/visitors-osteria.json";
import yusure from "./pagespeed-fixtures/visitors-yusure.json";
import { describeVisitor, MAX_VISITORS, visitorsOf, type Visitor } from "./visitors";

// Fixtures: real answers of 2026-12-22 (mobile, Lighthouse 13.9.0), trimmed to origins and to two requests per service.
const read = ({ lighthouseResult: { entities, audits } }: { lighthouseResult: { entities: unknown; audits: Parameters<typeof visitorsOf>[1] } }) =>
  visitorsOf(entities, audits);

const entity = (name: string, more: object = {}) => ({ name, origins: [`https://${name}`], ...more });
const request = (name: string, networkRequestTime: unknown, more: object = {}) => ({ url: `https://${name}/a?id=1`, entity: name, networkRequestTime, ...more });
const requests = (...items: object[]) => ({ "network-requests": { details: { items } } });
const only = (entities: unknown, audits = {}): Visitor => {
  const visitors = visitorsOf(entities, audits)!;
  expect(visitors).toHaveLength(1);
  return visitors[0];
};

describe("visitorsOf", () => {
  it("lists a restaurant's services in order of arrival, without the site itself", () => {
    expect(read(osteria)).toEqual([
      { name: "Google Fonts", category: "cdn", hosts: ["fonts.googleapis.com"], arrival: 214, bytes: 1296 },
      { name: "Google Tag Manager", category: "tag-manager", hosts: ["www.googletagmanager.com"], arrival: 271, bytes: 313324 },
      { name: "Cookie-Script.com", category: "utility", hosts: ["cdn.cookie-script.com"], arrival: 778, bytes: 31317 },
      { name: "Facebook", category: "social", hosts: ["connect.facebook.net", "www.facebook.com"], arrival: 792, bytes: 240418 },
      { name: "Google Analytics", category: "analytics", hosts: ["www.google-analytics.com"], arrival: 1314, bytes: 804 },
    ]);
  });

  it("reads a news site: 16 services, and the hosts made up for each visit are masked", () => {
    const visitors = read(ansa)!;
    expect(visitors).toHaveLength(16);
    expect(visitors.map((v) => v.arrival)).toEqual(visitors.map((v) => v.arrival).toSorted((a, b) => a! - b!));
    expect(visitors.find((v) => v.name.startsWith("Nielsen"))?.hosts).toEqual([
      "cdn-gl.imrworldwide.com",
      "secure-it.imrworldwide.com",
      "*.nuid.imrworldwide.com",
    ]);
    // Without its unusual port.
    expect(visitors.find((v) => v.name === "pubtech.ai")?.hosts).toContain("producer-ovh-node01.intelligence.pubtech.ai");
  });

  it("nobody came in: an empty list, not a missing one", () => {
    expect(read(yusure)).toEqual([]);
  });

  it("without Lighthouse's entities it does not guess", () => {
    for (const entities of [undefined, null, [], "x", {}]) expect(visitorsOf(entities, requests(request("a.it", 1)))).toBeUndefined();
  });

  it("takes the earliest request, and the name when two arrive together", () => {
    const audits = requests(request("b.it", 900.4), request("b.it", 300.4), request("a.it", 300.2), request("c.it", 10));
    expect(visitorsOf([entity("b.it"), entity("a.it"), entity("c.it")], audits)?.map((v) => [v.name, v.arrival])).toEqual([
      ["c.it", 10],
      ["a.it", 300],
      ["b.it", 300],
    ]);
  });

  it("puts who has no time last, with null and never 0", () => {
    const visitors = visitorsOf([entity("a.it"), entity("b.it"), entity("c.it")], requests(request("a.it", "300"), request("b.it", 50), request("c.it", -1)));
    expect(visitors?.map((v) => [v.name, v.arrival])).toEqual([
      ["b.it", 50],
      ["a.it", null],
      ["c.it", null],
    ]);
  });

  it("weighs with Lighthouse's own total, else the sum of the requests, else nothing", () => {
    const network = requests(request("a.it", 1, { transferSize: 10 }), request("a.it", 2, { transferSize: 5 }));
    const total = { "third-parties-insight": { details: { items: [{ entity: "a.it", transferSize: 40 }] } } };
    expect(only([entity("a.it")], { ...network, ...total }).bytes).toBe(40);
    expect(only([entity("a.it")], network).bytes).toBe(15);
    expect(only([entity("a.it")]).bytes).toBeNull();
  });

  it("keeps host names only: no path, query, port or user", () => {
    const visitor = only([{ name: "a", origins: ["https://user:pass@x.a.it:8443/path?id=SECRET#SECRET", "https://x.a.it"] }]);
    expect(visitor.hosts).toEqual(["x.a.it"]);
    expect(JSON.stringify(visitor)).not.toMatch(/SECRET|path|pass|8443/);
  });

  it("skips what is not a web service: data:, blob:, browser extensions", () => {
    const entities = ["data:text/plain,x", "blob:https://a.it/1", "chrome-extension://abc", "", 3].map((origin, i) => ({ name: `n${i}`, origins: [origin] }));
    expect(visitorsOf(entities, {})).toEqual([]);
  });

  it("survives malformed answers", () => {
    const entities = [null, 1, {}, { name: 2 }, { name: "no origins" }, { name: "bad", origins: "https://a.it" }, entity("ok.it", { category: 5 })];
    const audits = { "network-requests": { details: { items: "x" } }, "third-parties-insight": { details: { items: [null, 1] } } };
    expect(visitorsOf(entities, audits)).toEqual([{ name: "ok.it", category: null, hosts: ["ok.it"], arrival: null, bytes: null }]);
  });

  it("caps the list, the hosts and the length of names", () => {
    const many = Array.from({ length: 60 }, (_, i) => entity(`s${i}.it`));
    expect(visitorsOf(many, {})).toHaveLength(MAX_VISITORS);
    const long = only([{ name: "x".repeat(500), origins: Array.from({ length: 9 }, (_, i) => `https://h${i}.it`) }]);
    expect(long.name).toHaveLength(80);
    expect(long.hosts).toHaveLength(5);
  });
});

describe("describeVisitor", () => {
  const visitor = (name: string, category: string | null): Visitor => ({ name, category, hosts: ["x.it"], arrival: null, bytes: null });

  it("uses Lighthouse's category, and YuSure's list where that would mislead", () => {
    expect(describeVisitor(visitor("Google Fonts", "cdn"))).toEqual({ label: "Google Fonts", family: "supplier" });
    expect(describeVisitor(visitor("iubenda", "utility"))).toEqual({ label: "iubenda", family: "doorkeeper" });
    expect(describeVisitor(visitor("pbstck.com", null))).toEqual({ label: "Pubstack", family: "advertiser" });
  });

  it("is unknown without a category, with a new one, or with the name of an Object property", () => {
    for (const v of [visitor("a.it", null), visitor("a.it", "nuova"), visitor("constructor", "toString")]) {
      expect(describeVisitor(v)).toEqual({ label: v.name, family: "unknown" });
    }
  });

  it("has texts for every family it can answer", () => {
    const families = [...Object.values(VISITOR_CATEGORIES), ...Object.values(VISITOR_NAMES).map((known) => known.family)];
    for (const family of families) expect(VISITOR_FAMILIES[family]).toBeDefined();
  });
});
