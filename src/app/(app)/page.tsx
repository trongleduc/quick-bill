import { Suspense } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { ComparisonCard } from "@/components/comparison";
import { CopyButton } from "@/components/copy-button";
import { ExpenseForm } from "@/components/expense-form";
import { MonthSwitcher } from "@/components/month-switcher";
import { PageSkeleton } from "@/components/skeleton";
import { Card, CardHeader, Empty, PageHeader, Stat, Tag } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { CATEGORIES } from "@/lib/categories";
import {
  billGrandTotal,
  getBillMonth,
  getExpenses,
  getSettlements,
  listActiveMembers,
  listPaymentAccounts,
  memberBillTotal,
} from "@/lib/data";
import { formatVND } from "@/lib/money";
import { currentMonth, formatShortDate, formatTime, monthLabel, resolveMonth, shiftMonth } from "@/lib/month";

export default function OverviewPage(props: PageProps<"/">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Overview searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Overview({ searchParams }: { searchParams: PageProps<"/">["searchParams"] }) {
  const user = await requireUser();
  const sp = await searchParams;
  const today = currentMonth();
  const month = resolveMonth(sp.m);
  const prev = shiftMonth(month, -1);

  const [bill, prevBill, expenses, settlements, members, accounts] = await Promise.all([
    getBillMonth(month),
    getBillMonth(prev),
    getExpenses(month),
    getSettlements(month),
    listActiveMembers(),
    listPaymentAccounts(),
  ]);

  const myBill = memberBillTotal(bill, user.id);
  const houseTotal = billGrandTotal(bill);
  const spentTotal = expenses.reduce((s, e) => s + e.amount, 0);
  const mine = settlements.get(user.id);
  const hasBill = Object.keys(bill.entries).length > 0;
  const suggestions = [...new Set(expenses.map((e) => e.description))].slice(0, 12);

  const perPerson = (key: "electricity" | "water") => {
    const e = bill.entries[key];
    const n = e ? Object.keys(e.shares).length : 0;
    return e && n ? Math.round(e.total / n) : null;
  };
  const point = (b: typeof bill, key: "electricity" | "water") => ({
    total: b.entries[key]?.total ?? null,
    usage: b.entries[key]?.usage ?? null,
  });

  return (
    <>
      <PageHeader title={monthLabel(month)} description={`Chào ${user.name}, đây là tình hình tiền nhà và chi tiêu chung.`}>
        <MonthSwitcher month={month} basePath="/" today={today} />
      </PageHeader>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat
          tone="primary"
          label="Tiền nhà của bạn"
          value={hasBill ? formatVND(myBill) : "Chưa có"}
          sub={hasBill ? `Cả nhà ${formatVND(houseTotal)}` : "Quản trị chưa nhập tháng này"}
        />
        <Stat
          label="Bạn đã chi cho nhà"
          value={formatVND(mine?.spent ?? 0)}
          sub={`${expenses.filter((e) => e.memberId === user.id).length} khoản trong tháng`}
        />
        <Stat
          label="Nhà còn nợ bạn"
          value={formatVND(mine?.carryOut ?? 0)}
          sub={mine && mine.paid > 0 ? `Đã nhận lại ${formatVND(mine.paid)}` : "Chuyển sang tháng sau"}
        />
        <Stat label="Tổng chi tiêu chung" value={formatVND(spentTotal)} sub={`${expenses.length} khoản của cả nhà`} />
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader
            title="Tiền nhà của bạn"
            hint={hasBill ? "Phần của bạn trong từng khoản" : undefined}
            action={
              <Link href={month === today ? "/bills" : `/bills?m=${month}`} className="flex items-center gap-1 text-[13px] font-medium text-primary-ink hover:underline">
                Bảng chi tiết <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            }
          />
          {hasBill ? (
            <ul className="divide-y divide-line">
              {CATEGORIES.filter((c) => bill.entries[c.key]).map((c) => {
                const e = bill.entries[c.key]!;
                const share = e.shares[user.id] ?? 0;
                return (
                  <li key={c.key} className="flex items-center gap-3 px-4 py-2.5 text-sm sm:px-5">
                    <span className="flex-1">{c.label}</span>
                    <Tag>{e.mode === "split" ? "Chia đều" : "Theo người"}</Tag>
                    <span className={`num w-28 text-right font-medium ${share === 0 ? "text-muted" : ""}`}>{formatVND(share)}</span>
                  </li>
                );
              })}
              <li className="flex items-center justify-between bg-surface-2/60 px-4 py-3 text-sm font-semibold sm:px-5">
                <span>Tổng phải đóng</span>
                <span className="num">{formatVND(myBill)}</span>
              </li>
            </ul>
          ) : (
            <Empty title="Chưa có tiền nhà tháng này">
              {user.isAdmin ? (
                <Link href={`/bills/edit?m=${month}`} className="font-medium text-primary-ink hover:underline">
                  Nhập tiền nhà ngay
                </Link>
              ) : (
                "Khi quản trị nhập xong, phần của bạn sẽ hiện ở đây."
              )}
            </Empty>
          )}
        </Card>

        <div className="grid content-start gap-3 sm:grid-cols-2 lg:grid-cols-1">
          <ComparisonCard
            kind="electricity"
            month={month}
            prevMonth={prev}
            current={point(bill, "electricity")}
            previous={point(prevBill, "electricity")}
            perPerson={perPerson("electricity")}
          />
          <ComparisonCard
            kind="water"
            month={month}
            prevMonth={prev}
            current={point(bill, "water")}
            previous={point(prevBill, "water")}
            perPerson={perPerson("water")}
          />
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader title="Ghi khoản chi chung" hint="Ví dụ: đổi bình nước 55k, mua gas, đồ dùng chung." />
          <div className="p-4 sm:p-5">
            <ExpenseForm
              members={members.map((m) => ({ id: m.id, name: m.name }))}
              currentUserId={user.id}
              isAdmin={user.isAdmin}
              suggestions={suggestions}
              compact
            />
          </div>
        </Card>

        <Card>
          <CardHeader
            title="Khoản chi gần đây"
            action={
              <Link href={month === today ? "/expenses" : `/expenses?m=${month}`} className="flex items-center gap-1 text-[13px] font-medium text-primary-ink hover:underline">
                Xem tất cả <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            }
          />
          {expenses.length === 0 ? (
            <Empty title="Chưa có khoản chi nào" />
          ) : (
            <ul className="divide-y divide-line">
              {expenses.slice(0, 6).map((e) => (
                <li key={e.id} className="flex items-center gap-3 px-4 py-2.5 sm:px-5">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{e.description}</p>
                    <p className="num text-xs text-muted">
                      {e.memberName} · {formatShortDate(e.spentAt)} {formatTime(e.spentAt)}
                    </p>
                  </div>
                  <span className="num text-sm font-semibold">{formatVND(e.amount)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {accounts.length > 0 && (
        <Card className="mt-5">
          <CardHeader
            title="Chuyển khoản"
            action={
              <Link href="/banks" className="flex items-center gap-1 text-[13px] font-medium text-primary-ink hover:underline">
                Tất cả <ArrowRight className="size-3.5" aria-hidden />
              </Link>
            }
          />
          <ul className="grid divide-y divide-line sm:grid-cols-2 sm:divide-y-0">
            {accounts.slice(0, 4).map((a) => (
              <li key={a.id} className="flex items-center gap-3 px-4 py-3 sm:px-5">
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted">{a.title}</p>
                  <p className="num truncate text-sm font-semibold">{a.accountNumber}</p>
                  <p className="truncate text-xs text-fg-2">
                    {a.holderName} · {a.bankName}
                  </p>
                </div>
                <CopyButton value={a.accountNumber} label="Chép số" />
              </li>
            ))}
          </ul>
        </Card>
      )}
    </>
  );
}
