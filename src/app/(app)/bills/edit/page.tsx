import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { PageSkeleton } from "@/components/skeleton";
import { PageHeader } from "@/components/ui";
import { requireAdminPage } from "@/lib/auth";
import { getBillMonth, getCategorySettings, listAllMembers } from "@/lib/data";
import { currentMonth, monthLabel, resolveMonth, shiftMonth } from "@/lib/month";
import { BillEditor } from "./bill-editor";

export const metadata: Metadata = { title: "Nhập tiền nhà" };

export default function EditBillsPage(props: PageProps<"/bills/edit">) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <EditBills searchParams={props.searchParams} />
    </Suspense>
  );
}

async function EditBills({ searchParams }: { searchParams: PageProps<"/bills/edit">["searchParams"] }) {
  await requireAdminPage();
  const sp = await searchParams;
  const month = resolveMonth(sp.m);
  const today = currentMonth();

  const [bill, prevBill, settings, allMembers] = await Promise.all([
    getBillMonth(month),
    getBillMonth(shiftMonth(month, -1)),
    getCategorySettings(),
    listAllMembers(),
  ]);

  const involved = new Set(Object.values(bill.entries).flatMap((e) => Object.keys(e?.shares ?? {}).map(Number)));
  const members = allMembers
    .filter((m) => (!m.archived && m.inHouse) || involved.has(m.id))
    .map((m) => ({ id: m.id, name: m.name, inHouse: m.inHouse && !m.archived }));

  return (
    <>
      <Link
        href={month === today ? "/bills" : `/bills?m=${month}`}
        className="mb-3 inline-flex items-center gap-1 text-[13px] font-medium text-muted hover:text-fg"
      >
        <ChevronLeft className="size-4" aria-hidden /> Tiền nhà
      </Link>
      <PageHeader
        title={`Nhập tiền nhà ${monthLabel(month).toLowerCase()}`}
        description="Mỗi khoản có thể chia đều cho những người được chọn, hoặc nhập riêng số tiền của từng người."
      />
      {members.length === 0 ? (
        <p className="rounded-xl border border-line bg-surface p-5 text-sm text-muted">
          Chưa có ai ở trong nhà.{" "}
          <Link href="/members" className="font-medium text-primary-ink hover:underline">
            Thêm thành viên
          </Link>{" "}
          trước nhé.
        </p>
      ) : (
        <BillEditor month={month} members={members} settings={settings} bill={bill} prevBill={prevBill} />
      )}
    </>
  );
}
