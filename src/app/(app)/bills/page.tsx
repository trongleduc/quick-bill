import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { Pencil } from "lucide-react";
import { ComparisonCard } from "@/components/comparison";
import { MonthSwitcher } from "@/components/month-switcher";
import { PageSkeleton } from "@/components/skeleton";
import { Avatar, Card, CardHeader, Empty, PageHeader, Tag, buttonClass, cn } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { CATEGORIES } from "@/lib/categories";
import { colorMap } from "@/lib/colors";
import { billGrandTotal, getBillMonth, getCategoryTrend, listAllMembers, memberBillTotal } from "@/lib/data";
import { formatVND } from "@/lib/money";
import { currentMonth, formatShortDate, formatTime, monthLabel, resolveMonth, shiftMonth } from "@/lib/month";

export const metadata: Metadata = { title: "Tiền nhà" };

export default function BillsPage(props: PageProps<"/bills">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Bills searchParams={props.searchParams} />
    </Suspense>
  );
}

async function Bills({ searchParams }: { searchParams: PageProps<"/bills">["searchParams"] }) {
  const user = await requireUser();
  const sp = await searchParams;
  const today = currentMonth();
  const month = resolveMonth(sp.m);
  const prev = shiftMonth(month, -1);

  const [bill, prevBill, members, elecTrend, waterTrend] = await Promise.all([
    getBillMonth(month),
    getBillMonth(prev),
    listAllMembers(),
    getCategoryTrend("electricity", month),
    getCategoryTrend("water", month),
  ]);

  const colors = colorMap(members.filter((m) => !m.archived).map((m) => m.id));
  const rows = CATEGORIES.filter((c) => bill.entries[c.key]);
  const involved = new Set(rows.flatMap((c) => Object.keys(bill.entries[c.key]!.shares).map(Number)));
  const people = members.filter((m) => involved.has(m.id));
  const total = billGrandTotal(bill);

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
      <PageHeader
        title="Tiền nhà"
        description={
          bill.updatedAt
            ? `${monthLabel(month)} · cập nhật ${formatTime(bill.updatedAt)} ngày ${formatShortDate(bill.updatedAt)}`
            : monthLabel(month)
        }
      >
        <MonthSwitcher month={month} basePath="/bills" today={today} />
        {user.isAdmin && (
          <Link href={`/bills/edit?m=${month}`} className={buttonClass("primary")}>
            <Pencil className="size-4" aria-hidden />
            {rows.length ? "Sửa" : "Nhập tiền nhà"}
          </Link>
        )}
      </PageHeader>

      {rows.length === 0 ? (
        <Card>
          <Empty title={`Chưa có tiền nhà ${monthLabel(month).toLowerCase()}`}>
            {user.isAdmin ? "Bấm “Nhập tiền nhà” để chia các khoản cho mọi người." : "Quản trị sẽ nhập và chia các khoản sớm thôi."}
          </Empty>
        </Card>
      ) : (
        <>
          {/* Desktop / tablet: categories × people */}
          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] border-collapse text-sm">
                <thead>
                  <tr className="border-b border-line bg-surface-2/60 text-left text-[13px] text-muted">
                    <th scope="col" className="px-5 py-2.5 font-medium">
                      Khoản
                    </th>
                    {people.map((p) => (
                      <th
                        key={p.id}
                        scope="col"
                        className={cn("px-3 py-2.5 text-right font-medium", p.id === user.id && "text-primary-ink")}
                      >
                        <span className="inline-flex items-center gap-1.5">
                          <span className="size-2 rounded-full" style={{ background: colors.get(p.id) ?? "var(--s-other)" }} aria-hidden />
                          {p.name}
                          {p.id === user.id && " (bạn)"}
                        </span>
                      </th>
                    ))}
                    <th scope="col" className="px-5 py-2.5 text-right font-medium">
                      Tổng
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((c) => {
                    const e = bill.entries[c.key]!;
                    return (
                      <tr key={c.key} className="hover:bg-surface-2/50">
                        <th scope="row" className="px-5 py-3 text-left font-normal">
                          <span className="flex items-center gap-2">
                            {c.label}
                            <Tag>{e.mode === "split" ? "Chia đều" : "Theo người"}</Tag>
                          </span>
                        </th>
                        {people.map((p) => {
                          const v = e.shares[p.id];
                          return (
                            <td
                              key={p.id}
                              className={cn("num px-3 py-3 text-right", p.id === user.id && "bg-primary-soft/40", !v && "text-muted")}
                            >
                              {v ? formatVND(v) : "—"}
                            </td>
                          );
                        })}
                        <td className="num px-5 py-3 text-right font-medium">{formatVND(e.total)}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-line-strong bg-surface-2/60 font-semibold">
                    <th scope="row" className="px-5 py-3 text-left">
                      Phải đóng
                    </th>
                    {people.map((p) => (
                      <td key={p.id} className={cn("num px-3 py-3 text-right", p.id === user.id && "text-primary-ink")}>
                        {formatVND(memberBillTotal(bill, p.id))}
                      </td>
                    ))}
                    <td className="num px-5 py-3 text-right">{formatVND(total)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </Card>

          {/* Mobile: one card per person, you first */}
          <div className="flex flex-col gap-3 md:hidden">
            {[...people].sort((a, b) => (a.id === user.id ? -1 : b.id === user.id ? 1 : 0)).map((p) => (
              <details
                key={p.id}
                open={p.id === user.id}
                className="group rounded-xl border border-line bg-surface shadow-card [&_summary::-webkit-details-marker]:hidden"
              >
                <summary className="flex cursor-pointer list-none items-center gap-3 px-4 py-3">
                  <Avatar name={p.name} color={colors.get(p.id)} />
                  <span className="flex-1 text-sm font-medium">
                    {p.name}
                    {p.id === user.id && <span className="text-muted"> (bạn)</span>}
                  </span>
                  <span className="num text-[15px] font-semibold">{formatVND(memberBillTotal(bill, p.id))}</span>
                </summary>
                <ul className="divide-y divide-line border-t border-line">
                  {rows.map((c) => {
                    const v = bill.entries[c.key]!.shares[p.id] ?? 0;
                    return (
                      <li key={c.key} className="flex justify-between px-4 py-2 text-[13px]">
                        <span className="text-fg-2">{c.label}</span>
                        <span className={cn("num", !v && "text-muted")}>{v ? formatVND(v) : "—"}</span>
                      </li>
                    );
                  })}
                </ul>
              </details>
            ))}
            <div className="flex items-center justify-between rounded-xl bg-surface-2 px-4 py-3 text-sm font-semibold">
              <span>Tổng cả nhà</span>
              <span className="num">{formatVND(total)}</span>
            </div>
          </div>
        </>
      )}

      <section className="mt-6">
        <h2 className="mb-3 text-[15px] font-semibold">Điện nước so với tháng trước</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <ComparisonCard
            kind="electricity"
            month={month}
            prevMonth={prev}
            current={point(bill, "electricity")}
            previous={point(prevBill, "electricity")}
            perPerson={perPerson("electricity")}
            trend={elecTrend}
          />
          <ComparisonCard
            kind="water"
            month={month}
            prevMonth={prev}
            current={point(bill, "water")}
            previous={point(prevBill, "water")}
            perPerson={perPerson("water")}
            trend={waterTrend}
          />
        </div>
      </section>

      {rows.length > 0 && (
        <Card className="mt-6">
          <CardHeader title="Tổng theo khoản" hint="Tỷ trọng của từng khoản trong tổng tiền nhà" />
          <ul className="flex flex-col gap-3 p-4 sm:p-5">
            {rows.map((c) => {
              const v = bill.entries[c.key]!.total;
              const pct = total ? (v / total) * 100 : 0;
              return (
                <li key={c.key} className="grid grid-cols-[7.5rem_1fr_auto] items-center gap-3 text-[13px] sm:grid-cols-[9rem_1fr_7rem]">
                  <span className="truncate text-fg-2">{c.label}</span>
                  <span className="h-2 overflow-hidden rounded-full bg-surface-2">
                    <span className="block h-full rounded-full" style={{ width: `${pct}%`, background: "var(--bar)" }} />
                  </span>
                  <span className="num text-right font-medium">{formatVND(v)}</span>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </>
  );
}
