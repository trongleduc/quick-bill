"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";
import { saveSettlement } from "@/app/actions";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Modal } from "@/components/modal";
import { MoneyInput } from "@/components/money-input";
import { Field, buttonClass } from "@/components/ui";
import type { SettlementRow } from "@/lib/data";
import { formatVND } from "@/lib/money";

export function SettlementEdit({ month, name, row }: { month: string; name: string; row: SettlementRow }) {
  const [open, setOpen] = useState(false);
  const [paid, setPaid] = useState<number | null>(row.paid || null);
  const [carry, setCarry] = useState<number | null>(row.carryOverridden ? row.carryOut : null);
  const auto = row.owed - (paid ?? 0);

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setPaid(row.paid || null);
          setCarry(row.carryOverridden ? row.carryOut : null);
          setOpen(true);
        }}
        aria-label={`Thanh toán cho ${name}`}
        className={buttonClass("ghost", "sm", "px-2")}
      >
        <Pencil className="size-3.5" aria-hidden />
        <span className="hidden sm:inline">Thanh toán</span>
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={`Thanh toán cho ${name}`}>
        <ActionForm action={saveSettlement} quietSuccess onSuccess={() => setOpen(false)} className="flex flex-col gap-4">
          <input type="hidden" name="month" value={month} />
          <input type="hidden" name="memberId" value={row.memberId} />

          <dl className="grid grid-cols-3 gap-2 rounded-lg bg-surface-2 p-3 text-[13px]">
            <div>
              <dt className="text-muted">Nợ tháng trước</dt>
              <dd className="num font-medium">{formatVND(row.carryIn)}</dd>
            </div>
            <div>
              <dt className="text-muted">Chi tháng này</dt>
              <dd className="num font-medium">{formatVND(row.spent)}</dd>
            </div>
            <div>
              <dt className="text-muted">Cần trả</dt>
              <dd className="num font-semibold">{formatVND(row.owed)}</dd>
            </div>
          </dl>

          <Field label="Đã thanh toán trong tháng" htmlFor="settle-paid">
            <div className="flex gap-2">
              <div className="flex-1">
                <MoneyInput id="settle-paid" name="paid" value={paid} onValueChange={setPaid} placeholder="0" />
              </div>
              <button type="button" onClick={() => setPaid(Math.max(0, row.owed))} className={buttonClass("secondary")}>
                Trả đủ
              </button>
            </div>
          </Field>

          <Field
            label="Còn nợ, chuyển sang tháng sau"
            htmlFor="settle-carry"
            hint={
              carry === null
                ? `Tự tính: ${formatVND(auto)}. Chỉ nhập khi muốn ghi số khác.`
                : "Đang dùng số bạn nhập. Xóa trống để quay về tự tính."
            }
          >
            <MoneyInput id="settle-carry" name="carry" value={carry} onValueChange={setCarry} placeholder={new Intl.NumberFormat("vi-VN").format(auto)} showPreview />
          </Field>

          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className={buttonClass("ghost")}>
              Hủy
            </button>
            <SubmitButton>Lưu</SubmitButton>
          </div>
        </ActionForm>
      </Modal>
    </>
  );
}
