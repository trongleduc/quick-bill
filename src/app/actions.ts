"use server";

import { hash, compare } from "bcryptjs";
import { redirect } from "next/navigation";
import { refresh } from "next/cache";
import { db, ensureSchema, isUniqueViolation } from "@/lib/db";
import { createSession, deleteSession } from "@/lib/session";
import { AuthError, actionAdmin, actionUser } from "@/lib/auth";
import { CATEGORIES, type BillMode, isCategory, splitEvenly } from "@/lib/categories";
import { parseMoney } from "@/lib/money";
import { fromVNLocalInput, isMonth } from "@/lib/month";

export type ActionState = { ok: boolean; message?: string; at?: number } | null;

const ok = (message?: string): ActionState => ({ ok: true, message, at: Date.now() });
const fail = (message: string): ActionState => ({ ok: false, message, at: Date.now() });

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

function readExpense(fd: FormData) {
  const amount = parseMoney(fd.get("amount"));
  const description = str(fd, "description");
  const rawTime = str(fd, "spentAt");
  const spentAt = rawTime ? fromVNLocalInput(rawTime) : new Date();
  if (amount === null || amount <= 0) return { error: "Nhập số tiền, ví dụ 55000 hoặc 55k." } as const;
  if (amount > MAX_AMOUNT) return { error: "Số tiền quá lớn." } as const;
  if (!description) return { error: "Ghi rõ đã chi cho việc gì." } as const;
  if (description.length > 200) return { error: "Mô tả tối đa 200 ký tự." } as const;
  if (!spentAt) return { error: "Thời gian không hợp lệ." } as const;
  return { amount, description, spentAt } as const;
}

export async function addExpense(_: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await actionUser();
    const parsed = readExpense(fd);
    if ("error" in parsed) return fail(parsed.error!);
    const memberId = user.isAdmin ? (intOf(fd, "memberId") ?? user.id) : user.id;

    await db()`
      INSERT INTO expenses (member_id, amount, description, spent_at)
      SELECT ${memberId}, ${parsed.amount}, ${parsed.description}, ${parsed.spentAt.toISOString()}
      WHERE EXISTS (SELECT 1 FROM members WHERE id = ${memberId} AND archived = FALSE)
    `;
    refresh();
    return ok("Đã ghi khoản chi.");
  });
}

export async function updateExpense(_: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await actionUser();
    const id = intOf(fd, "id");
    if (!id) return fail("Thiếu khoản chi.");
    const parsed = readExpense(fd);
    if ("error" in parsed) return fail(parsed.error!);

    const sql = db();
    const rows = user.isAdmin
      ? await sql`
          UPDATE expenses SET amount = ${parsed.amount}, description = ${parsed.description},
            spent_at = ${parsed.spentAt.toISOString()},
            member_id = COALESCE((SELECT id FROM members WHERE id = ${intOf(fd, "memberId")} AND archived = FALSE), member_id)
          WHERE id = ${id} RETURNING id`
      : await sql`
          UPDATE expenses SET amount = ${parsed.amount}, description = ${parsed.description},
            spent_at = ${parsed.spentAt.toISOString()}
          WHERE id = ${id} AND member_id = ${user.id} RETURNING id`;
    if (rows.length === 0) return fail("Bạn chỉ sửa được khoản chi của mình.");
    refresh();
    return ok("Đã cập nhật.");
  });
}

export async function deleteExpense(_: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    const user = await actionUser();
    const id = intOf(fd, "id");
    if (!id) return fail("Thiếu khoản chi.");
    const sql = db();
    const rows = user.isAdmin
      ? await sql`DELETE FROM expenses WHERE id = ${id} RETURNING id`
      : await sql`DELETE FROM expenses WHERE id = ${id} AND member_id = ${user.id} RETURNING id`;
    if (rows.length === 0) return fail("Bạn chỉ xóa được khoản chi của mình.");
    refresh();
    return ok("Đã xóa khoản chi.");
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

/* ───────────────────────── Payment accounts (admin) ───────────────────────── */

function readAccount(fd: FormData) {
  const title = str(fd, "title");
  const holderName = str(fd, "holderName");
  const bankName = str(fd, "bankName");
  const accountNumber = str(fd, "accountNumber").replace(/\s+/g, "");
  if (!title || !holderName || !bankName || !accountNumber) return { error: "Điền đủ tiêu đề, tên, ngân hàng và số tài khoản." } as const;
  if ([title, holderName, bankName].some((v) => v.length > 80) || accountNumber.length > 40) {
    return { error: "Thông tin quá dài." } as const;
  }
  return { title, holderName, bankName, accountNumber } as const;
}

export async function savePaymentAccount(_: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    await actionAdmin();
    const a = readAccount(fd);
    if ("error" in a) return fail(a.error!);
    const id = intOf(fd, "id");
    const sql = db();
    if (id) {
      await sql`
        UPDATE payment_accounts SET title = ${a.title}, holder_name = ${a.holderName},
          bank_name = ${a.bankName}, account_number = ${a.accountNumber}
        WHERE id = ${id}
      `;
    } else {
      await sql`
        INSERT INTO payment_accounts (title, holder_name, bank_name, account_number, sort_order)
        VALUES (${a.title}, ${a.holderName}, ${a.bankName}, ${a.accountNumber},
          (SELECT COALESCE(MAX(sort_order), 0) + 1 FROM payment_accounts))
      `;
    }
    refresh();
    return ok(id ? "Đã lưu tài khoản." : "Đã thêm tài khoản.");
  });
}

export async function deletePaymentAccount(_: ActionState, fd: FormData): Promise<ActionState> {
  return guarded(async () => {
    await actionAdmin();
    const id = intOf(fd, "id");
    if (!id) return fail("Thiếu tài khoản.");
    await db()`DELETE FROM payment_accounts WHERE id = ${id}`;
    refresh();
    return ok("Đã xóa tài khoản.");
  });
}
