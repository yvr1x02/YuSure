import { describe, expect, it } from "vitest";

import { withVerifiedTls } from "../../scripts/connection-string.mjs";

describe("withVerifiedTls", () => {
  it("turns Neon's sslmode=require into verify-full and keeps the rest", () => {
    const neon = "postgresql://user:secret@ep-x-pooler.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require";
    const result = new URL(withVerifiedTls(neon)!);
    expect(result.searchParams.get("sslmode")).toBe("verify-full");
    expect(result.searchParams.get("channel_binding")).toBe("require");
    expect(result.password).toBe("secret");
    expect(result.hostname).toBe("ep-x-pooler.eu-central-1.aws.neon.tech");
  });

  it("leaves strings without sslmode=require as they are, local Postgres included", () => {
    const local = "postgres://postgres:postgres@localhost:5433/yusure";
    expect(withVerifiedTls(local)).toBe(local);
    expect(withVerifiedTls(undefined)).toBeUndefined();
    const full = "postgres://u:p@h/db?sslmode=verify-full";
    expect(withVerifiedTls(full)).toBe(full);
  });
});
