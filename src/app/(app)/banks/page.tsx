import type { Metadata } from "next";
import { Suspense } from "react";
import { CopyButton } from "@/components/copy-button";
import { PageSkeleton } from "@/components/skeleton";
import { Card, Empty, PageHeader, cn } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { listPaymentAccounts } from "@/lib/data";
import { AccountActions, AddAccountButton } from "./account-dialogs";

export const metadata: Metadata = { title: "Chuyển khoản" };

export default function BanksPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Banks />
    </Suspense>
  );
}

function groupDigits(n: string) {
  return /^\d+$/.test(n) ? n.replace(/(\d{4})(?=\d)/g, "$1 ") : n;
}

async function Banks() {
  const user = await requireUser();
  const accounts = await listPaymentAccounts();

  return (
    <>
      <PageHeader
        title="Chuyển khoản"
        description="Tài khoản để đóng tiền nhà và thanh toán lại cho nhau. Ai cũng thêm được tài khoản của mình."
      >
        <AddAccountButton />
      </PageHeader>

      {accounts.length === 0 ? (
        <Card>
          <Empty title="Chưa có tài khoản nào">
            Thêm tài khoản ngân hàng để mọi người biết chuyển tiền vào đâu khi thanh toán lại cho bạn.
          </Empty>
        </Card>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {accounts.map((a) => (
            <Card key={a.id} className={cn("flex flex-col p-4 sm:p-5", a.createdById === user.id && "border-primary/40")}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-primary-ink">{a.title}</p>
                  <p className="mt-0.5 truncate text-sm text-fg-2">{a.bankName}</p>
                </div>
                {(user.isAdmin || a.createdById === user.id) && <AccountActions account={a} />}
              </div>
              <p className="num mt-4 text-xl font-semibold tracking-wide break-all">{groupDigits(a.accountNumber)}</p>
              <div className="mt-1 flex items-center justify-between gap-3">
                <p className="truncate text-sm font-medium uppercase tracking-wide text-fg-2">{a.holderName}</p>
                <CopyButton value={a.accountNumber} label="Chép số TK" className="-mr-2" />
              </div>
              <p className="mt-3 border-t border-line pt-2.5 text-xs text-muted">
                {a.createdById === user.id ? "Bạn đã thêm" : a.createdByName ? `${a.createdByName} đã thêm` : "Quản trị đã thêm"}
              </p>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
