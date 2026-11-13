import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { SCHEMA_STATEMENTS, SCHEMA_VERSION } from "./schema";

let client: NeonQueryFunction<false, false> | null = null;

export function db() {
  if (!client) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL chưa được cấu hình (xem .env.example)");
    client = neon(url);
  }
  return client;
}

export async function ensureSchema() {
  const sql = db();
  for (const statement of SCHEMA_STATEMENTS) {
    await sql.query(statement);
  }
  await sql`
    INSERT INTO app_meta (key, value) VALUES ('schema_version', ${String(SCHEMA_VERSION)})
    ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value
  `;
}

let migration: Promise<void> | null = null;

/**
 * Brings an existing database up to SCHEMA_VERSION. One cheap query per server instance;
 * only runs the statements when the stored version is behind.
 */
export function ensureSchemaOnce() {
  migration ??= (async () => {
    try {
      const rows = await db()`SELECT value FROM app_meta WHERE key = 'schema_version'`;
      if (Number(rows[0]?.value ?? 0) >= SCHEMA_VERSION) return;
    } catch (err) {
      if (!isMissingTable(err)) throw err;
    }
    // Only migrate a database that has been set up; a fresh one is handled by /setup.
    const members = await db()`SELECT to_regclass('public.members') AS t`;
    if (members[0]?.t) await ensureSchema();
  })().catch((err) => {
    migration = null;
    throw err;
  });
  return migration;
}

/** Postgres "relation does not exist": schema not created yet. */
export function isMissingTable(err: unknown) {
  return typeof err === "object" && err !== null && "code" in err && (err as { code?: string }).code === "42P01";
}

/** Postgres unique violation. */
export function isUniqueViolation(err: unknown) {
  return typeof err === "object" && err !== null && "code" in err && (err as { code?: string }).code === "23505";
}
