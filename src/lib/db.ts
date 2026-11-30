import { attachDatabasePool } from "@vercel/functions";
import { Pool } from "pg";

import { withVerifiedTls } from "../../scripts/connection-string.mjs";

/**
 * The only connection to Neon, server side (ADR-0001, ADR-0003). DATABASE_URL is the pooled
 * string, with sslmode=require made verify-full (ADR-0001); no query runs until one is needed,
 * so the build does not need it.
 */
export const pool = new Pool({ connectionString: withVerifiedTls(process.env.DATABASE_URL) });
// Releases idle clients before Fluid compute suspends the function.
attachDatabasePool(pool);
