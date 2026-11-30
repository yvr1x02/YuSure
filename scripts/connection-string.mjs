// Neon's strings say sslmode=require. pg 8 already verifies the certificate for it, but pg 9
// will follow libpq and stop verifying (ADR-0001): verify-full keeps the check, now and then.
// .mjs, as migrate.mjs: the app and the migrations share it.

/**
 * @param {string | undefined} connectionString
 * @returns {string | undefined} the same string, with sslmode=require turned into verify-full
 */
export function withVerifiedTls(connectionString) {
  if (!connectionString) return connectionString;
  const url = new URL(connectionString);
  if (url.searchParams.get("sslmode") !== "require") return connectionString;
  url.searchParams.set("sslmode", "verify-full");
  return url.toString();
}
