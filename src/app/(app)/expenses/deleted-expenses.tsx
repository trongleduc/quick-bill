"use client";

import { useState } from "react";
import { ChevronDown, RotateCcw, Trash2 } from "lucide-react";
import { purgeExpense, restoreExpense } from "@/app/actions";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Modal } from "@/components/modal";
import { buttonClass } from "@/components/ui";
import { formatVND } from "@/lib/money";

export type TrashItem = {
  id: number;
  description: string;
  amount: number;
  memberName: string;
  spentLabel: string;
  deletedLabel: string;
};

export function DeletedExpenses({ items }: { items: TrashItem[] }) {
  const [purging, setPurging] = useState<TrashItem | null>(null);

  return (
    <details className="group mt-5 rounded-xl border border-dashed border-line-strong [&_summary::-webkit-details-marker]:hidden">
      <summary className="flex cursor-pointer list-none items-center gap-2 px-4 py-3 text-sm sm:px-5">
        <Trash2 className="size-4 text-muted" aria-hidden />
        <span className="flex-1">
          <span className="font-medium">Thùng rác</span>
          <span className="text-muted"> · {items.length} khoản đã xóa trong tháng</span>
        </span>
        <ChevronDown className="size-4 text-muted transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <ul className="divide-y divide-line border-t border-line">
        {items.map((it) => (
          <li key={it.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-5">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-fg-2 line-through decoration-muted/60">{it.description}</p>
              <p className="num text-xs text-muted">
                {it.memberName} · {it.spentLabel} · {it.deletedLabel}
              </p>
            </div>
            <span className="num text-sm text-muted">{formatVND(it.amount)}</span>
            <div className="flex gap-1">
              <ActionForm action={restoreExpense} quietSuccess>
                <input type="hidden" name="id" value={it.id} />
                <SubmitButton variant="secondary" size="sm">
                  <RotateCcw className="size-3.5" aria-hidden />
                  Khôi phục
                </SubmitButton>
              </ActionForm>
              <button type="button" onClick={() => setPurging(it)} className={buttonClass("ghost", "sm", "text-danger")}>
                Xóa hẳn
              </button>
            </div>
          </li>
        ))}
      </ul>

      <Modal open={purging !== null} onClose={() => setPurging(null)} title="Xóa vĩnh viễn?">
        {purging && (
          <ActionForm action={purgeExpense} quietSuccess onSuccess={() => setPurging(null)}>
            <input type="hidden" name="id" value={purging.id} />
            <p className="text-sm text-fg-2">
              <span className="font-medium text-fg">{purging.description}</span> ·{" "}
              <span className="num">{formatVND(purging.amount)}</span> của {purging.memberName} sẽ bị xóa khỏi database và không khôi phục
              được nữa.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setPurging(null)} className={buttonClass("ghost")}>
                Hủy
              </button>
              <SubmitButton variant="danger">Xóa vĩnh viễn</SubmitButton>
            </div>
          </ActionForm>
        )}
      </Modal>
    </details>
  );
}
