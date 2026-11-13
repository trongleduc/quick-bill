// Idempotent schema, safe to run many times (CREATE ... IF NOT EXISTS).
// Imported by the setup action and by scripts/db-setup.mjs, so keep it free of imports.
export const SCHEMA_STATEMENTS: string[] = [
  `CREATE TABLE IF NOT EXISTS members (
    id SERIAL PRIMARY KEY,
    name TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    is_admin BOOLEAN NOT NULL DEFAULT FALSE,
    in_house BOOLEAN NOT NULL DEFAULT TRUE,
    archived BOOLEAN NOT NULL DEFAULT FALSE,
    sort_order INT NOT NULL DEFAULT 0,
    session_version INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE TABLE IF NOT EXISTS bill_category_settings (
    key TEXT PRIMARY KEY,
    mode TEXT NOT NULL CHECK (mode IN ('split', 'individual')),
    enabled BOOLEAN NOT NULL DEFAULT TRUE
  )`,
  `CREATE TABLE IF NOT EXISTS bills (
    month TEXT NOT NULL,
    category TEXT NOT NULL,
    mode TEXT NOT NULL CHECK (mode IN ('split', 'individual')),
    total BIGINT NOT NULL DEFAULT 0,
    usage NUMERIC,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (month, category)
  )`,
  `CREATE TABLE IF NOT EXISTS bill_shares (
    month TEXT NOT NULL,
    category TEXT NOT NULL,
    member_id INT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    amount BIGINT NOT NULL DEFAULT 0,
    PRIMARY KEY (month, category, member_id),
    FOREIGN KEY (month, category) REFERENCES bills(month, category) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS expenses (
    id SERIAL PRIMARY KEY,
    member_id INT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    amount BIGINT NOT NULL CHECK (amount > 0),
    description TEXT NOT NULL,
    spent_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
  `CREATE INDEX IF NOT EXISTS expenses_spent_at_idx ON expenses (spent_at)`,
  `CREATE TABLE IF NOT EXISTS settlements (
    month TEXT NOT NULL,
    member_id INT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    paid BIGINT NOT NULL DEFAULT 0,
    carry_override BIGINT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (month, member_id)
  )`,
  `CREATE TABLE IF NOT EXISTS payment_accounts (
    id SERIAL PRIMARY KEY,
    title TEXT NOT NULL,
    holder_name TEXT NOT NULL,
    bank_name TEXT NOT NULL,
    account_number TEXT NOT NULL,
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`,
];
