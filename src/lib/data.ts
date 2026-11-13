import "server-only";
import { db } from "./db";
import { CATEGORIES, type BillMode, type CategoryKey, isCategory } from "./categories";
import { monthRange, shiftMonth } from "./month";

// Neon returns BIGINT / NUMERIC / COUNT as strings.
const num = (v: unknown) => (v === null || v === undefined ? 0 : Number(v));

/* ───────────────────────── Members ───────────────────────── */

export type Member = {
  id: number;
  name: string;
  isAdmin: boolean;
  inHouse: boolean;
  archived: boolean;
  sortOrder: number;
};

function toMember(r: Record<string, unknown>): Member {
  return {
    id: r.id as number,
    name: r.name as string,
    isAdmin: r.is_admin as boolean,
    inHouse: r.in_house as boolean,
    archived: r.archived as boolean,
    sortOrder: r.sort_order as number,
  };
}

export async function countMembers() {
  const rows = await db()`SELECT COUNT(*) AS n FROM members`;
  return num(rows[0]?.n);
}

/** Every account, archived ones included, in display order. */
export async function listAllMembers(): Promise<Member[]> {
  const rows = await db()`
    SELECT id, name, is_admin, in_house, archived, sort_order
    FROM members ORDER BY sort_order, id
  `;
  return rows.map(toMember);
}

/** Accounts that can sign in. */
export async function listActiveMembers(): Promise<Member[]> {
  return (await listAllMembers()).filter((m) => !m.archived);
}

/** People who live in the house: they take part in bills. */
export async function listHouseMembers(): Promise<Member[]> {
  return (await listActiveMembers()).filter((m) => m.inHouse);
}

/* ───────────────────────── Bill settings ───────────────────────── */

export type CategorySetting = { key: CategoryKey; label: string; mode: BillMode; enabled: boolean; usageUnit?: string };

export async function getCategorySettings(): Promise<CategorySetting[]> {
  const rows = await db()`SELECT key, mode, enabled FROM bill_category_settings`;
  const byKey = new Map(rows.map((r) => [r.key as string, r]));
  return CATEGORIES.map((c) => {
    const r = byKey.get(c.key);
    return {
      key: c.key,
      label: c.label,
      usageUnit: c.usageUnit,
      mode: (r?.mode as BillMode) ?? c.defaultMode,
      enabled: r ? (r.enabled as boolean) : true,
    };
  });
}

/* ───────────────────────── Bills ───────────────────────── */

export type BillEntry = {
  category: CategoryKey;
  mode: BillMode;
  total: number;
  usage: number | null;
  shares: Record<number, number>;
};

export type BillMonth = {
  month: string;
  entries: Partial<Record<CategoryKey, BillEntry>>;
  updatedAt: string | null;
};

export async function getBillMonth(month: string): Promise<BillMonth> {
  const sql = db();
  const [bills, shares] = await Promise.all([
    sql`SELECT category, mode, total, usage, updated_at FROM bills WHERE month = ${month}`,
    sql`SELECT category, member_id, amount FROM bill_shares WHERE month = ${month}`,
  ]);
  const entries: BillMonth["entries"] = {};
  let updatedAt: string | null = null;
  for (const b of bills) {
    if (!isCategory(b.category)) continue;
    entries[b.category] = {
      category: b.category,
      mode: b.mode as BillMode,
      total: num(b.total),
      usage: b.usage === null ? null : num(b.usage),
      shares: {},
    };
    const ts = new Date(b.updated_at as string).toISOString();
    if (!updatedAt || ts > updatedAt) updatedAt = ts;
  }
  for (const s of shares) {
    const e = isCategory(s.category) ? entries[s.category] : undefined;
    if (e) e.shares[s.member_id as number] = num(s.amount);
  }
  return { month, entries, updatedAt };
}

export function memberBillTotal(bill: BillMonth, memberId: number) {
  let sum = 0;
  for (const e of Object.values(bill.entries)) sum += e?.shares[memberId] ?? 0;
  return sum;
}

export function billGrandTotal(bill: BillMonth) {
  let sum = 0;
  for (const e of Object.values(bill.entries)) sum += e?.total ?? 0;
  return sum;
}

export type TrendPoint = { month: string; total: number | null; usage: number | null };

/** Last `count` months (ending at `month`) for one category. Months with no bill have total = null. */
export async function getCategoryTrend(category: CategoryKey, month: string, count = 6): Promise<TrendPoint[]> {
  const from = shiftMonth(month, -(count - 1));
  const rows = await db()`
    SELECT month, total, usage FROM bills
    WHERE category = ${category} AND month >= ${from} AND month <= ${month}
  `;
  const byMonth = new Map(rows.map((r) => [r.month as string, r]));
  return Array.from({ length: count }, (_, i) => {
    const m = shiftMonth(from, i);
    const r = byMonth.get(m);
    return {
      month: m,
      total: r ? num(r.total) : null,
      usage: r && r.usage !== null ? num(r.usage) : null,
    };
  });
}

/* ───────────────────────── Expenses ───────────────────────── */

export type Expense = {
  id: number;
  memberId: number;
  memberName: string;
  amount: number;
  description: string;
  spentAt: string;
  /** Who typed it in, when it wasn't the spender (admin entering on someone's behalf). */
  createdByName: string | null;
  updatedAt: string | null;
  updatedByName: string | null;
};

export type DeletedExpense = Expense & { deletedAt: string; deletedByName: string | null };

const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : null);

function toExpense(r: Record<string, unknown>): Expense {
  const createdBy = r.created_by as number | null;
  return {
    id: r.id as number,
    memberId: r.member_id as number,
    memberName: r.member_name as string,
    amount: num(r.amount),
    description: r.description as string,
    spentAt: iso(r.spent_at)!,
    createdByName: createdBy && createdBy !== r.member_id ? ((r.created_by_name as string) ?? null) : null,
    updatedAt: iso(r.updated_at),
    updatedByName: (r.updated_by_name as string) ?? null,
  };
}

export async function getExpenses(month: string): Promise<Expense[]> {
  const { start, end } = monthRange(month);
  const rows = await db()`
    SELECT e.id, e.member_id, m.name AS member_name, e.amount, e.description, e.spent_at,
      e.created_by, cb.name AS created_by_name, e.updated_at, ub.name AS updated_by_name
    FROM expenses e
    JOIN members m ON m.id = e.member_id
    LEFT JOIN members cb ON cb.id = e.created_by
    LEFT JOIN members ub ON ub.id = e.updated_by
    WHERE e.deleted_at IS NULL
      AND e.spent_at >= ${start.toISOString()} AND e.spent_at < ${end.toISOString()}
    ORDER BY e.spent_at DESC, e.id DESC
  `;
  return rows.map(toExpense);
}

/** Admin trash: expenses of this month that were deleted (soft). */
export async function getDeletedExpenses(month: string): Promise<DeletedExpense[]> {
  const { start, end } = monthRange(month);
  const rows = await db()`
    SELECT e.id, e.member_id, m.name AS member_name, e.amount, e.description, e.spent_at,
      e.created_by, cb.name AS created_by_name, e.updated_at, ub.name AS updated_by_name,
      e.deleted_at, del.name AS deleted_by_name
    FROM expenses e
    JOIN members m ON m.id = e.member_id
    LEFT JOIN members cb ON cb.id = e.created_by
    LEFT JOIN members ub ON ub.id = e.updated_by
    LEFT JOIN members del ON del.id = e.deleted_by
    WHERE e.deleted_at IS NOT NULL
      AND e.spent_at >= ${start.toISOString()} AND e.spent_at < ${end.toISOString()}
    ORDER BY e.deleted_at DESC
  `;
  return rows.map((r) => ({ ...toExpense(r), deletedAt: iso(r.deleted_at)!, deletedByName: (r.deleted_by_name as string) ?? null }));
}

/* ───────────────────────── Settlements ───────────────────────── */

export type SettlementRow = {
  memberId: number;
  spent: number; // spent this month for the house
  carryIn: number; // still owed from earlier months
  owed: number; // carryIn + spent
  paid: number; // reimbursed this month
  carryOut: number; // what rolls into next month
  carryOverridden: boolean;
};

/**
 * Walks every month up to `month` to compute what each person is still owed.
 * carryOut(m) = override ?? carryIn(m) + spent(m) - paid(m); carryIn(m+1) = carryOut(m).
 */
export async function getSettlements(month: string): Promise<Map<number, SettlementRow>> {
  const sql = db();
  const { end } = monthRange(month);
  const [spentRows, settleRows] = await Promise.all([
    sql`
      SELECT to_char(spent_at AT TIME ZONE 'Asia/Ho_Chi_Minh', 'YYYY-MM') AS month, member_id, SUM(amount) AS total
      FROM expenses WHERE deleted_at IS NULL AND spent_at < ${end.toISOString()}
      GROUP BY 1, 2
    `,
    sql`SELECT month, member_id, paid, carry_override FROM settlements WHERE month <= ${month}`,
  ]);

  type Cell = { spent: number; paid: number; override: number | null };
  const grid = new Map<number, Map<string, Cell>>();
  const cell = (memberId: number, m: string) => {
    let row = grid.get(memberId);
    if (!row) grid.set(memberId, (row = new Map()));
    let c = row.get(m);
    if (!c) row.set(m, (c = { spent: 0, paid: 0, override: null }));
    return c;
  };
  for (const r of spentRows) cell(r.member_id as number, r.month as string).spent = num(r.total);
  for (const r of settleRows) {
    const c = cell(r.member_id as number, r.month as string);
    c.paid = num(r.paid);
    c.override = r.carry_override === null ? null : num(r.carry_override);
  }

  const result = new Map<number, SettlementRow>();
  for (const [memberId, months] of grid) {
    let carry = 0;
    const sorted = [...months.keys()].filter((m) => m < month).sort();
    for (const m of sorted) {
      const c = months.get(m)!;
      carry = c.override ?? carry + c.spent - c.paid;
    }
    const cur = months.get(month) ?? { spent: 0, paid: 0, override: null };
    const owed = carry + cur.spent;
    result.set(memberId, {
      memberId,
      spent: cur.spent,
      carryIn: carry,
      owed,
      paid: cur.paid,
      carryOut: cur.override ?? owed - cur.paid,
      carryOverridden: cur.override !== null,
    });
  }
  return result;
}

export function emptySettlement(memberId: number): SettlementRow {
  return { memberId, spent: 0, carryIn: 0, owed: 0, paid: 0, carryOut: 0, carryOverridden: false };
}

/* ───────────────────────── Payment accounts ───────────────────────── */

export type PaymentAccount = {
  id: number;
  title: string;
  holderName: string;
  bankName: string;
  accountNumber: string;
  /** Member who added it; null for accounts from before members could add their own. */
  createdById: number | null;
  createdByName: string | null;
};

export async function listPaymentAccounts(): Promise<PaymentAccount[]> {
  const rows = await db()`
    SELECT a.id, a.title, a.holder_name, a.bank_name, a.account_number, a.created_by, m.name AS created_by_name
    FROM payment_accounts a LEFT JOIN members m ON m.id = a.created_by
    ORDER BY a.sort_order, a.id
  `;
  return rows.map((r) => ({
    id: r.id as number,
    title: r.title as string,
    holderName: r.holder_name as string,
    bankName: r.bank_name as string,
    accountNumber: r.account_number as string,
    createdById: (r.created_by as number | null) ?? null,
    createdByName: (r.created_by_name as string | null) ?? null,
  }));
}
