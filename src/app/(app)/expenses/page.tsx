import type { Metadata } from "next";
import { Suspense } from "react";
import { ExpenseDonut, type DonutSlice } from "@/components/expense-donut";
import { ExpenseForm } from "@/components/expense-form";
import { ExpenseList } from "@/components/expense-list";
import { MonthSwitcher } from "@/components/month-switcher";
import { PageSkeleton } from "@/components/skeleton";
import { Avatar, Card, CardHeader, Empty, PageHeader, Stat, cn } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { colorMap } from "@/lib/colors";
import { emptySettlement, getDeletedExpenses, getExpenses, getSettlements, listAllMembers } from "@/lib/data";
import { toExpenseView } from "@/lib/expense-view";
import { formatVND } from "@/lib/money";
import { currentMonth, formatShortDate, formatTime, monthLabel, resolveMonth, shiftMonth } from "@/lib/month";
import { DeletedExpenses, type TrashItem } from "./deleted-expenses";
import { SettlementEdit } from "./settlement-edit";

export const metadata: Metadata = { title: "Chi tiêu chung" };

export default function ExpensesPage(props: PageProps<"/expenses">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Expenses searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Expenses({ searchParams }: { searchParams: PageProps<"/expenses">["searchParams"] }) {
  const user = await requireUser();
  const sp = await searchParams;
  const today = currentMonth();
  const month = resolveMonth(sp.m);

  const [expenses, settlements, allMembers, deleted] = await Promise.all([
    getExpenses(month),
    getSettlements(month),
    listAllMembers(),
    user.isAdmin ? getDeletedExpenses(month) : Promise.resolve([]),
  ]);

  const active = allMembers.filter((m) => !m.archived);
  const colors = colorMap(active.map((m) => m.id));
  const colorOf = (id: number) => colors.get(id) ?? "var(--s-other)";
  const nameOf = new Map(allMembers.map((m) => [m.id, m.name]));

  const total = expenses.reduce((s, e) => s + e.amount, 0);
  const houseCount = active.filter((m) => m.inHouse).length;
  const views = expenses.map(toExpenseView);
  const trash: TrashItem[] = deleted.map((d) => ({
    id: d.id,
    description: d.description,
    amount: d.amount,
    memberName: d.memberName,
    spentLabel: formatShortDate(d.spentAt),
    deletedLabel: `${d.deletedByName ? `${d.deletedByName} xóa` : "Đã xóa"} ${formatTime(d.deletedAt)} ${formatShortDate(d.deletedAt)}`,
  }));

  const slices: DonutSlice[] = allMembers
    .map((m) => {
      const mine = expenses.filter((e) => e.memberId === m.id);
      return {
        id: m.id,
        name: m.name,
        color: colorOf(m.id),
        total: mine.reduce((s, e) => s + e.amount, 0),
        items: mine.map((e) => ({ id: e.id, description: e.description, amount: e.amount, when: formatShortDate(e.spentAt) })),
      };
    })
    .filter((s) => s.total > 0);

  const settleRows = allMembers
    .map((m) => settlements.get(m.id) ?? emptySettlement(m.id))
    .filter((r) => r.owed !== 0 || r.paid !== 0 || r.carryOut !== 0 || (user.isAdmin && active.some((m) => m.id === r.memberId && m.inHouse)));
  const stillOwed = settleRows.reduce((s, r) => s + r.carryOut, 0);
  const paidTotal = settleRows.reduce((s, r) => s + r.paid, 0);

  const memberOptions = active.map((m) => ({ id: m.id, name: m.name, color: colorOf(m.id) }));
  const suggestions = [...new Set(expenses.map((e) => e.description))].slice(0, 15);

  return (
    <>
      <PageHeader title="Chi tiêu chung" description={`Những khoản mọi người đã bỏ tiền ra cho việc chung · ${monthLabel(month)}`}>
        <MonthSwitcher month={month} basePath="/expenses" today={today} />
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat tone="primary" label="Tổng chi tháng này" value={formatVND(total)} sub={`${expenses.length} khoản`} />
        <Stat
          label="Nếu chia đều"
          value={houseCount ? formatVND(Math.round(total / houseCount)) : "—"}
          sub={`cho ${houseCount} người trong nhà`}
        />
        <Stat label="Đã thanh toán lại" value={formatVND(paidTotal)} sub="trong tháng này" />
        <Stat label="Còn phải trả" value={formatVND(stillOwed)} sub={`chuyển sang ${monthLabel(shiftMonth(month, 1)).toLowerCase()}`} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.4fr)]">
        <Card>
          <CardHeader title="Ghi khoản chi" hint="Thời gian mặc định là lúc bấm lưu, có thể đổi." />
          <div className="p-4 sm:p-5">
            <ExpenseForm members={memberOptions} currentUserId={user.id} isAdmin={user.isAdmin} suggestions={suggestions} compact />
          </div>
        </Card>
        <Card>
          <CardHeader title="Ai đã chi bao nhiêu" hint="Chạm vào phần biểu đồ hoặc tên để xem từng khoản" />
          <div className="p-4 sm:p-5">
            <ExpenseDonut slices={slices} total={total} />
          </div>
        </Card>
      </div>

      <Card className="mt-5">
        <CardHeader
          title="Thanh toán lại"
          hint="Tổng tiền mỗi người đã chi ra, cộng phần còn nợ từ tháng trước. Phần chưa trả hết tự chuyển sang tháng sau."
        />
        {settleRows.length === 0 ? (
          <Empty title="Chưa có gì cần thanh toán" />
        ) : (
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[640px] text-sm">
                <thead>
                  <tr className="border-b border-line bg-surface-2/60 text-[13px] text-muted">
                    <th scope="col" className="px-5 py-2.5 text-left font-medium">Người</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Nợ tháng trước</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Chi tháng này</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Cần trả</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Đã trả</th>
                    <th scope="col" className="px-3 py-2.5 text-right font-medium">Còn nợ → tháng sau</th>
                    {user.isAdmin && <th scope="col" className="w-0 px-3 py-2.5"><span className="sr-only">Sửa</span></th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {settleRows.map((r) => (
                    <tr key={r.memberId} className={cn(r.memberId === user.id && "bg-primary-soft/30")}>
                      <th scope="row" className="px-5 py-3 text-left font-medium">
                        <span className="flex items-center gap-2.5">
                          <Avatar name={nameOf.get(r.memberId) ?? "?"} color={colorOf(r.memberId)} size={26} />
                          {nameOf.get(r.memberId)}
                        </span>
                      </th>
                      <td className={cn("num px-3 py-3 text-right", !r.carryIn && "text-muted")}>{formatVND(r.carryIn)}</td>
                      <td className={cn("num px-3 py-3 text-right", !r.spent && "text-muted")}>{formatVND(r.spent)}</td>
                      <td className="num px-3 py-3 text-right font-medium">{formatVND(r.owed)}</td>
                      <td className={cn("num px-3 py-3 text-right", r.paid ? "text-down" : "text-muted")}>{formatVND(r.paid)}</td>
                      <td className="num px-3 py-3 text-right font-semibold">
                        {formatVND(r.carryOut)}
                        {r.carryOverridden && <span className="ml-1 text-xs font-normal text-muted" title="Số do quản trị nhập">*</span>}
                      </td>
                      {user.isAdmin && (
                        <td className="px-3 py-2 text-right">
                          <SettlementEdit month={month} name={nameOf.get(r.memberId) ?? ""} row={r} />
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-line md:hidden">
              {settleRows.map((r) => (
                <li key={r.memberId} className="px-4 py-3">
                  <div className="flex items-center gap-2.5">
                    <Avatar name={nameOf.get(r.memberId) ?? "?"} color={colorOf(r.memberId)} />
                    <span className="flex-1 text-sm font-medium">{nameOf.get(r.memberId)}</span>
                    {user.isAdmin && <SettlementEdit month={month} name={nameOf.get(r.memberId) ?? ""} row={r} />}
                  </div>
                  <dl className="mt-2 grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <dt className="text-muted">Cần trả</dt>
                      <dd className="num text-[13px] font-medium">{formatVND(r.owed)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Đã trả</dt>
                      <dd className="num text-[13px] font-medium">{formatVND(r.paid)}</dd>
                    </div>
                    <div>
                      <dt className="text-muted">Còn nợ</dt>
                      <dd className="num text-[13px] font-semibold">{formatVND(r.carryOut)}</dd>
                    </div>
                  </dl>
                  {r.carryIn !== 0 && (
                    <p className="num mt-1.5 text-xs text-muted">
                      Gồm {formatVND(r.carryIn)} nợ từ tháng trước + {formatVND(r.spent)} chi tháng này
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <Card className="mt-5 overflow-hidden">
        <CardHeader title="Danh sách khoản chi" hint={`${expenses.length} khoản · ${formatVND(total)}`} />
        <ExpenseList
          expenses={views}
          members={memberOptions}
          currentUserId={user.id}
          isAdmin={user.isAdmin}
          suggestions={suggestions}
        />
      </Card>

      {user.isAdmin && trash.length > 0 && <DeletedExpenses items={trash} />}
    </>
  );
}
