import "server-only";
import { neon, type NeonQueryFunction } from "@neondatabase/serverless";
import { SCHEMA_STATEMENTS } from "./schema";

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
}

/** Postgres "relation does not exist": schema not created yet. */
export function isMissingTable(err: unknown) {
  return typeof err === "object" && err !== null && "code" in err && (err as { code?: string }).code === "42P01";
}

/** Postgres unique violation. */
export function isUniqueViolation(err: unknown) {
  return typeof err === "object" && err !== null && "code" in err && (err as { code?: string }).code === "23505";
}
