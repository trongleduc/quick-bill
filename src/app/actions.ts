"use server";

import { hash, compare } from "bcryptjs";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { db, ensureSchema, isUniqueViolation } from "@/lib/db";
import { createSession, deleteSession } from "@/lib/session";
import { AuthError, actionAdmin, actionUser } from "@/lib/auth";
import { CATEGORIES, type BillMode, isCategory, splitEvenly } from "@/lib/categories";
import { formatVND, parseMoney } from "@/lib/money";
import { currentMonth, formatShortDate, formatTime, fromVNLocalInput, isMonth, monthLabel, monthOf } from "@/lib/month";

export type ActionState = {
  ok: boolean;
  message?: string;
  at?: number;
  /** Soft problems: the form shows them and asks the person to confirm ("Vẫn lưu"). */
  warnings?: string[];
  /** Id of a just-deleted row, so the UI can offer "Hoàn tác". */
  undoId?: number;
} | null;

const ok = (message?: string, extra?: Partial<NonNullable<ActionState>>): ActionState => ({ ok: true, message, at: Date.now(), ...extra });
const fail = (message: string): ActionState => ({ ok: false, message, at: Date.now() });
const confirmNeeded = (warnings: string[]): ActionState => ({ ok: false, warnings, at: Date.now() });

async function guarded(fn: () => Promise<ActionState>): Promise<ActionState> {
  try {
    return await fn();
  } catch (err) {
    if (err instanceof AuthError) return fail(err.message);
    console.error(err);
    return fail("Có lỗi xảy ra, thử lại sau nhé.");
  }
}

const str = (fd: FormData, key: string) => String(fd.get(key) ?? "").trim();
const intOf = (fd: FormData, key: string) => {
  const n = Number(fd.get(key));
  return Number.isInteger(n) ? n : null;
};
const MAX_AMOUNT = 1_000_000_000;

/* ───────────────────────── Setup & auth ───────────────────────── */

export async function setupAdmin(_: ActionState, fd: FormData): Promise<ActionState> {
  const name = str(fd, "name");
  const password = String(fd.get("password") ?? "");
  const inHouse = fd.get("inHouse") === "on";
  if (name.length < 1 || name.length > 40) return fail("Tên cần từ 1 đến 40 ký tự.");
  if (password.length < 6) return fail("Mật khẩu cần ít nhất 6 ký tự.");

  let member: { id: number; session_version: number };
  try {
    await ensureSchema();
    const sql = db();
    const existing = await sql`SELECT COUNT(*) AS n FROM members`;
    if (Number(existing[0].n) > 0) return fail("Ứng dụng đã được thiết lập. Hãy đăng nhập.");

    const passwordHash = await hash(password, 10);
    const rows = await sql`
      INSERT INTO members (name, password_hash, is_admin, in_house, sort_order)
      VALUES (${name}, ${passwordHash}, TRUE, ${inHouse}, 0)
      RETURNING id, session_version
    `;
    member = rows[0] as typeof member;
    for (const c of CATEGORIES) {
      await sql`
        INSERT INTO bill_category_settings (key, mode, enabled)
        VALUES (${c.key}, ${c.defaultMode}, TRUE) ON CONFLICT (key) DO NOTHING
      `;
    }
  } catch (err) {
    console.error(err);
    return fail("Không kết nối được database. Kiểm tra DATABASE_URL.");
  }
  await createSession(member.id, member.session_version);
  redirect("/members");
}

export async function login(_: ActionState, fd: FormData): Promise<ActionState> {
  const memberId = intOf(fd, "memberId");
  const password = String(fd.get("password") ?? "");
  if (!memberId) return fail("Hãy chọn tên của bạn.");
  if (!password) return fail("Nhập mật khẩu đã được cấp.");

  const rows = await db()`
    SELECT id, password_hash, session_version FROM members WHERE id = ${memberId} AND archived = FALSE
  `;
  const row = rows[0];
  const valid = row ? await compare(password, row.password_hash as string) : false;
  if (!row || !valid) return fail("Mật khẩu không đúng.");

  await createSession(row.id as number, row.session_version as number);
  redirect("/");
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}

export async function changePassword(_: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await actionUser();
    const current = String(fd.get("current") ?? "");
    const next = String(fd.get("next") ?? "");
    const confirm = String(fd.get("confirm") ?? "");
    if (next.length < 6) return fail("Mật khẩu mới cần ít nhất 6 ký tự.");
    if (next !== confirm) return fail("Hai lần nhập mật khẩu mới không khớp.");

    const sql = db();
    const rows = await sql`SELECT password_hash FROM members WHERE id = ${user.id}`;
    if (!(await compare(current, rows[0].password_hash as string))) return fail("Mật khẩu hiện tại không đúng.");

    const passwordHash = await hash(next, 10);
    const updated = await sql`
      UPDATE members SET password_hash = ${passwordHash}, session_version = session_version + 1
      WHERE id = ${user.id} RETURNING session_version
    `;
    await createSession(user.id, updated[0].session_version as number);
    return ok("Đã đổi mật khẩu.");
  });
}

/* ───────────────────────── Members (admin) ───────────────────────── */

export async function addMember(_: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    await actionAdmin();
    const name = str(fd, "name");
    const password = String(fd.get("password") ?? "");
    if (name.length < 1 || name.length > 40) return fail("Tên cần từ 1 đến 40 ký tự.");
    if (password.length < 6) return fail("Mật khẩu cần ít nhất 6 ký tự.");

    const passwordHash = await hash(password, 10);
    try {
      await db()`
        INSERT INTO members (name, password_hash, is_admin, in_house, sort_order)
        VALUES (${name}, ${passwordHash}, ${fd.get("isAdmin") === "on"}, TRUE,
          (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM members))
      `;
    } catch (err) {
      if (isUniqueViolation(err)) return fail(`Đã có thành viên tên "${name}".`);
      throw err;
    }
    refresh();
    return ok(`Đã thêm ${name}.`);
  });
}

export async function updateMember(_: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const admin = await actionAdmin();
    const id = intOf(fd, "id");
    const name = str(fd, "name");
    const password = String(fd.get("password") ?? "");
    const isAdmin = fd.get("isAdmin") === "on";
    const inHouse = fd.get("inHouse") === "on";
    const archived = fd.get("archived") === "on";
    if (!id) return fail("Thiếu thành viên.");
    if (name.length < 1 || name.length > 40) return fail("Tên cần từ 1 đến 40 ký tự.");
    if (password && password.length < 6) return fail("Mật khẩu mới cần ít nhất 6 ký tự.");
    if (id === admin.id && (!isAdmin || archived)) {
      return fail("Bạn không thể tự gỡ quyền quản trị hoặc ẩn tài khoản của chính mình.");
    }

    const sql = db();
    try {
      await sql`
        UPDATE members SET name = ${name}, is_admin = ${isAdmin}, in_house = ${inHouse}, archived = ${archived},
          session_version = session_version + ${archived ? 1 : 0}
        WHERE id = ${id}
      `;
    } catch (err) {
      if (isUniqueViolation(err)) return fail(`Đã có thành viên tên "${name}".`);
      throw err;
    }
    if (password) {
      const passwordHash = await hash(password, 10);
      const rows = await sql`
        UPDATE members SET password_hash = ${passwordHash}, session_version = session_version + 1
        WHERE id = ${id} RETURNING session_version
      `;
      if (id === admin.id) await createSession(id, rows[0].session_version as number);
    }
    refresh();
    return ok(password ? `Đã lưu và cấp mật khẩu mới cho ${name}.` : `Đã lưu ${name}.`);
  });
}

export async function deleteMember(_: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const admin = await actionAdmin();
    const id = intOf(fd, "id");
    if (!id) return fail("Thiếu thành viên.");
    if (id === admin.id) return fail("Bạn không thể xóa chính mình.");
    await db()`DELETE FROM members WHERE id = ${id}`;
    refresh();
    return ok("Đã xóa thành viên.");
  });
}

export async function moveMember(fd: FormData) {
  await actionAdmin();
  const id = intOf(fd, "id");
  const dir = fd.get("dir") === "up" ? -1 : 1;
  if (!id) return;
  const sql = db();
  const rows = await sql`SELECT id FROM members ORDER BY sort_order, id`;
  const ids = rows.map((r) => r.id as number);
  const i = ids.indexOf(id);
  const j = i + dir;
  if (i < 0 || j < 0 || j >= ids.length) return;
  [ids[i], ids[j]] = [ids[j], ids[i]];
  await sql`
    UPDATE members AS m SET sort_order = v.ord
    FROM (SELECT unnest(${ids}::int[]) AS id, generate_subscripts(${ids}::int[], 1) AS ord) AS v
    WHERE m.id = v.id
  `;
  refresh();
}

export async function saveCategorySettings(_: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    await actionAdmin();
    const sql = db();
    for (const c of CATEGORIES) {
      const mode: BillMode = fd.get(`mode_${c.key}`) === "individual" ? "individual" : "split";
      const enabled = fd.get(`enabled_${c.key}`) === "on";
      await sql`
        INSERT INTO bill_category_settings (key, mode, enabled) VALUES (${c.key}, ${mode}, ${enabled})
        ON CONFLICT (key) DO UPDATE SET mode = EXCLUDED.mode, enabled = EXCLUDED.enabled
      `;
    }
    refresh();
    return ok("Đã lưu cài đặt các khoản.");
  });
}

/* ───────────────────────── Bills (admin) ───────────────────────── */

export type BillInput = {
  category: string;
  mode: BillMode;
  total: number;
  usage: number | null;
  participants: number[];
  amounts: Record<string, number>;
};

export async function saveBills(month: string, inputs: BillInput[]): Promise<ActionState> {
  return guarded(async () => {
    await actionAdmin();
    if (!isMonth(month)) return fail("Tháng không hợp lệ.");
    if (!Array.isArray(inputs)) return fail("Dữ liệu không hợp lệ.");

    const sql = db();
    const memberRows = await sql`SELECT id FROM members WHERE archived = FALSE`;
    const validIds = new Set(memberRows.map((r) => r.id as number));
    const isAmount = (n: unknown): n is number => typeof n === "number" && Number.isSafeInteger(n) && n >= 0 && n <= MAX_AMOUNT;

    const bills: { category: string; mode: BillMode; total: number; usage: number | null }[] = [];
    const shares: { category: string; memberId: number; amount: number }[] = [];

    for (const input of inputs) {
      if (!isCategory(input?.category)) continue;
      const label = CATEGORIES.find((c) => c.key === input.category)!.label;
      const usage = typeof input.usage === "number" && Number.isFinite(input.usage) && input.usage >= 0 ? input.usage : null;

      if (input.mode === "split") {
        if (!isAmount(input.total)) return fail(`${label}: số tiền không hợp lệ.`);
        const people = [...new Set(input.participants ?? [])].filter((id) => validIds.has(id));
        if (input.total === 0 && usage === null) continue;
        if (input.total > 0 && people.length === 0) return fail(`${label}: chọn ít nhất một người để chia.`);
        bills.push({ category: input.category, mode: "split", total: input.total, usage });
        splitEvenly(input.total, people.length).forEach((amount, i) =>
          shares.push({ category: input.category, memberId: people[i], amount }),
        );
      } else {
        let total = 0;
        const rows: typeof shares = [];
        for (const [key, amount] of Object.entries(input.amounts ?? {})) {
          const memberId = Number(key);
          if (!validIds.has(memberId) || amount === 0) continue;
          if (!isAmount(amount)) return fail(`${label}: số tiền không hợp lệ.`);
          total += amount;
          rows.push({ category: input.category, memberId, amount });
        }
        if (total === 0 && usage === null) continue;
        bills.push({ category: input.category, mode: "individual", total, usage });
        shares.push(...rows);
      }
    }

    await sql.transaction([
      sql`DELETE FROM bills WHERE month = ${month}`,
      sql`
        INSERT INTO bills (month, category, mode, total, usage)
        SELECT ${month}, c, m, t, u FROM unnest(
          ${bills.map((b) => b.category)}::text[],
          ${bills.map((b) => b.mode)}::text[],
          ${bills.map((b) => b.total)}::bigint[],
          ${bills.map((b) => b.usage)}::numeric[]
        ) AS x(c, m, t, u)
      `,
      sql`
        INSERT INTO bill_shares (month, category, member_id, amount)
        SELECT ${month}, c, id, a FROM unnest(
          ${shares.map((s) => s.category)}::text[],
          ${shares.map((s) => s.memberId)}::int[],
          ${shares.map((s) => s.amount)}::bigint[]
        ) AS x(c, id, a)
      `,
    ]);
    refresh();
    return ok("Đã lưu tiền nhà.");
  });
}

/* ───────────────────────── Expenses ───────────────────────── */

const SMALL_AMOUNT = 1_000; // "55" typed instead of "55k"
const LARGE_AMOUNT = 2_000_000; // an extra zero slipped in
const MAX_PAST_DAYS = 400;
const FUTURE_SLACK_MS = 10 * 60 * 1000;

type ExpenseInput = { amount: number; description: string; spentAt: Date };

/** Hard validation: anything that fails here is never stored. */
function readExpense(fd: FormData): ExpenseInput | { error: string } {
  const amount = parseMoney(fd.get("amount"));
  const description = str(fd, "description").replace(/\s+/g, " ");
  const rawTime = str(fd, "spentAt");
  const spentAt = rawTime ? fromVNLocalInput(rawTime) : new Date();

  if (amount === null || amount <= 0) return { error: "Nhập số tiền, ví dụ 55000 hoặc 55k." };
  if (amount > MAX_AMOUNT) return { error: "Số tiền quá lớn." };
  if (description.length < 2) return { error: "Ghi rõ đã chi cho việc gì (ít nhất 2 ký tự)." };
  if (!/\p{L}/u.test(description)) return { error: "Mô tả cần có chữ, ví dụ “Đổi bình nước”." };
  if (description.length > 200) return { error: "Mô tả tối đa 200 ký tự." };
  if (!spentAt) return { error: "Thời gian không hợp lệ." };
  if (spentAt.getTime() > Date.now() + FUTURE_SLACK_MS) return { error: "Thời gian chi không thể ở tương lai." };
  if (spentAt.getTime() < Date.now() - MAX_PAST_DAYS * 86_400_000) return { error: "Thời gian quá xa, kiểm tra lại năm." };
  return { amount, description, spentAt };
}

/** Soft checks: likely mistakes the person must confirm before saving. */
async function expenseWarnings(input: ExpenseInput, memberId: number, excludeId: number | null) {
  const warnings: string[] = [];
  const { amount, description, spentAt } = input;

  if (amount < SMALL_AMOUNT) {
    warnings.push(`Số tiền chỉ ${formatVND(amount)}. Nếu ý bạn là ${formatVND(amount * 1000)}, hãy gõ “${amount}k”.`);
  }
  if (amount >= LARGE_AMOUNT) {
    warnings.push(`Khoản này khá lớn: ${formatVND(amount)}. Kiểm tra lại xem có thừa số 0 không.`);
  }

  const t = spentAt.toISOString();
  const dup = await db()`
    SELECT description, amount, spent_at FROM expenses
    WHERE member_id = ${memberId} AND amount = ${amount} AND deleted_at IS NULL
      AND id <> ${excludeId ?? 0}
      AND (
        (lower(description) = lower(${description})
          AND spent_at BETWEEN ${t}::timestamptz - interval '12 hours' AND ${t}::timestamptz + interval '12 hours')
        OR created_at > now() - interval '10 minutes'
      )
    ORDER BY spent_at DESC LIMIT 1
  `;
  if (dup[0]) {
    const d = dup[0];
    warnings.push(
      `Có thể bị trùng: đã có “${d.description}” ${formatVND(Number(d.amount))} lúc ${formatTime(d.spent_at as string)} ngày ${formatShortDate(d.spent_at as string)}.`,
    );
  }

  const month = monthOf(spentAt);
  if (month < currentMonth()) {
    warnings.push(`Khoản này thuộc ${monthLabel(month).toLowerCase()}, sẽ làm thay đổi số tiền cần thanh toán của tháng đó.`);
  }
  return warnings;
}

export async function addExpense(_: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await actionUser();
    const input = readExpense(fd);
    if ("error" in input) return fail(input.error);
    // Members always record their own spending; only admins may pick someone else.
    const memberId = user.isAdmin ? (intOf(fd, "memberId") ?? user.id) : user.id;

    if (fd.get("confirm") !== "1") {
      const warnings = await expenseWarnings(input, memberId, null);
      if (warnings.length) return confirmNeeded(warnings);
    }

    const rows = await db()`
      INSERT INTO expenses (member_id, amount, description, spent_at, created_by)
      SELECT ${memberId}, ${input.amount}, ${input.description}, ${input.spentAt.toISOString()}, ${user.id}
      WHERE EXISTS (SELECT 1 FROM members WHERE id = ${memberId} AND archived = FALSE)
      RETURNING id
    `;
    if (rows.length === 0) return fail("Người chi không hợp lệ.");
    refresh();
    return ok("Đã ghi khoản chi.");
  });
}

export async function updateExpense(_: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await actionUser();
    const id = intOf(fd, "id");
    if (!id) return fail("Thiếu khoản chi.");
    const input = readExpense(fd);
    if ("error" in input) return fail(input.error);

    const sql = db();
    const found = await sql`SELECT member_id FROM expenses WHERE id = ${id} AND deleted_at IS NULL`;
    if (!found[0]) return fail("Khoản chi này không còn nữa.");
    if (!user.isAdmin && found[0].member_id !== user.id) return fail("Bạn chỉ sửa được khoản chi của mình.");
    const memberId = user.isAdmin ? (intOf(fd, "memberId") ?? (found[0].member_id as number)) : user.id;

    if (fd.get("confirm") !== "1") {
      const warnings = await expenseWarnings(input, memberId, id);
      if (warnings.length) return confirmNeeded(warnings);
    }

    const rows = await sql`
      UPDATE expenses SET amount = ${input.amount}, description = ${input.description},
        spent_at = ${input.spentAt.toISOString()}, updated_at = now(), updated_by = ${user.id},
        member_id = COALESCE((SELECT id FROM members WHERE id = ${memberId} AND archived = FALSE), member_id)
      WHERE id = ${id} AND deleted_at IS NULL AND (${user.isAdmin} OR member_id = ${user.id})
      RETURNING id
    `;
    if (rows.length === 0) return fail("Bạn chỉ sửa được khoản chi của mình.");
    refresh();
    return ok("Đã cập nhật.");
  });
}

/** Soft delete: the row stays in the trash so it can be undone or restored by an admin. */
export async function deleteExpense(_: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await actionUser();
    const id = intOf(fd, "id");
    if (!id) return fail("Thiếu khoản chi.");
    const rows = await db()`
      UPDATE expenses SET deleted_at = now(), deleted_by = ${user.id}
      WHERE id = ${id} AND deleted_at IS NULL AND (${user.isAdmin} OR member_id = ${user.id})
      RETURNING id, description
    `;
    if (rows.length === 0) return fail("Bạn chỉ xóa được khoản chi của mình.");
    refresh();
    return ok(`Đã xóa “${rows[0].description}”.`, { undoId: id });
  });
}

/** Admins restore anything from the trash; members can undo only their own deletion. */
export async function restoreExpense(_: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await actionUser();
    const id = intOf(fd, "id");
    if (!id) return fail("Thiếu khoản chi.");
    const rows = await db()`
      UPDATE expenses SET deleted_at = NULL, deleted_by = NULL
      WHERE id = ${id} AND deleted_at IS NOT NULL
        AND (${user.isAdmin} OR (member_id = ${user.id} AND deleted_by = ${user.id}))
      RETURNING id
    `;
    if (rows.length === 0) return fail("Không khôi phục được khoản chi này.");
    refresh();
    return ok("Đã khôi phục.");
  });
}

/** Admin only: remove a trashed row for good. */
export async function purgeExpense(_: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    await actionAdmin();
    const id = intOf(fd, "id");
    if (!id) return fail("Thiếu khoản chi.");
    await db()`DELETE FROM expenses WHERE id = ${id} AND deleted_at IS NOT NULL`;
    refresh();
    return ok("Đã xóa vĩnh viễn.");
  });
}

/* ───────────────────────── Settlements (admin) ───────────────────────── */

export async function saveSettlement(_: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    await actionAdmin();
    const month = str(fd, "month");
    const memberId = intOf(fd, "memberId");
    if (!isMonth(month) || !memberId) return fail("Dữ liệu không hợp lệ.");

    const rawPaid = str(fd, "paid");
    const paid = rawPaid ? parseMoney(rawPaid) : 0;
    if (paid === null || paid > MAX_AMOUNT) return fail("Số tiền đã thanh toán không hợp lệ.");

    const rawCarry = str(fd, "carry");
    const negative = rawCarry.startsWith("-");
    const carryAbs = rawCarry ? parseMoney(rawCarry.replace(/^-/, "")) : null;
    if (rawCarry && (carryAbs === null || carryAbs > MAX_AMOUNT)) return fail("Số nợ chuyển tháng sau không hợp lệ.");
    const carry = carryAbs === null ? null : negative ? -carryAbs : carryAbs;

    await db()`
      INSERT INTO settlements (month, member_id, paid, carry_override, updated_at)
      VALUES (${month}, ${memberId}, ${paid}, ${carry}, now())
      ON CONFLICT (month, member_id) DO UPDATE
        SET paid = EXCLUDED.paid, carry_override = EXCLUDED.carry_override, updated_at = now()
    `;
    refresh();
    return ok("Đã lưu thanh toán.");
  });
}

/* ───────────────────────── Payment accounts ───────────────────────── */
// Everyone can add accounts. Members edit/delete only what they added; admins manage all.

function readAccount(fd: FormData) {
  const tidy = (k: string) => str(fd, k).replace(/\s+/g, " ");
  const title = tidy("title");
  const holderName = tidy("holderName");
  const bankName = tidy("bankName");
  const accountNumber = str(fd, "accountNumber").replace(/[\s.\-]/g, "");
  if (!title || !holderName || !bankName || !accountNumber) return { error: "Điền đủ tiêu đề, tên chủ tài khoản, ngân hàng và số tài khoản." } as const;
  if ([title, holderName, bankName].some((v) => v.length > 80)) return { error: "Thông tin quá dài (tối đa 80 ký tự)." } as const;
  if (!/^\d{6,19}$/.test(accountNumber)) return { error: "Số tài khoản chỉ gồm chữ số, từ 6 đến 19 số." } as const;
  if (!/\p{L}/u.test(holderName) || !/\p{L}/u.test(bankName)) return { error: "Tên chủ tài khoản và ngân hàng cần có chữ." } as const;
  return { title, holderName, bankName, accountNumber } as const;
}

export async function savePaymentAccount(_: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await actionUser();
    const a = readAccount(fd);
    if ("error" in a) return fail(a.error!);
    const id = intOf(fd, "id");
    const sql = db();

    // Permission first, so nobody learns anything about accounts they can't edit.
    if (id) {
      const owner = await sql`SELECT created_by FROM payment_accounts WHERE id = ${id}`;
      if (!owner[0] || (!user.isAdmin && owner[0].created_by !== user.id)) {
        return fail("Bạn chỉ sửa được tài khoản do mình thêm.");
      }
    }

    const dup = await sql`
      SELECT 1 FROM payment_accounts
      WHERE account_number = ${a.accountNumber} AND lower(bank_name) = lower(${a.bankName}) AND id <> ${id ?? 0}
      LIMIT 1
    `;
    if (dup.length) return fail("Tài khoản này đã có trong danh sách.");

    if (id) {
      const rows = await sql`
        UPDATE payment_accounts SET title = ${a.title}, holder_name = ${a.holderName},
          bank_name = ${a.bankName}, account_number = ${a.accountNumber}
        WHERE id = ${id} AND (${user.isAdmin} OR created_by = ${user.id})
        RETURNING id
      `;
      if (rows.length === 0) return fail("Bạn chỉ sửa được tài khoản do mình thêm.");
    } else {
      await sql`
        INSERT INTO payment_accounts (title, holder_name, bank_name, account_number, sort_order, created_by)
        VALUES (${a.title}, ${a.holderName}, ${a.bankName}, ${a.accountNumber},
          (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM payment_accounts), ${user.id})
      `;
    }
    refresh();
    return ok(id ? "Đã lưu tài khoản." : "Đã thêm tài khoản.");
  });
}

export async function deletePaymentAccount(_: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await actionUser();
    const id = intOf(fd, "id");
    if (!id) return fail("Thiếu tài khoản.");
    const rows = await db()`
      DELETE FROM payment_accounts WHERE id = ${id} AND (${user.isAdmin} OR created_by = ${user.id})
      RETURNING id
    `;
    if (rows.length === 0) return fail("Bạn chỉ xóa được tài khoản do mình thêm.");
    refresh();
    return ok("Đã xóa tài khoản.");
  });
}
