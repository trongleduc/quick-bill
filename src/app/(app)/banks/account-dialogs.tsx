"use client";

import { useState } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { deletePaymentAccount, savePaymentAccount } from "@/app/actions";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Modal } from "@/components/modal";
import { Field, buttonClass, inputClass } from "@/components/ui";
import type { PaymentAccount } from "@/lib/data";

function AccountForm({ account, onDone }: { account?: PaymentAccount; onDone: () => void }) {
  return (
    <ActionForm action={savePaymentAccount} quietSuccess onSuccess={onDone} className="flex flex-col gap-3.5">
      {account && <input type="hidden" name="id" value={account.id} />}
      <Field label="Tiêu đề" htmlFor="acc-title" hint="Ví dụ: Tiền nhà, Quỹ chung, Trả tiền chợ cho An">
        <input id="acc-title" name="title" defaultValue={account?.title} maxLength={80} className={inputClass} />
      </Field>
      <Field label="Tên chủ tài khoản" htmlFor="acc-holder">
        <input id="acc-holder" name="holderName" defaultValue={account?.holderName} maxLength={80} className={inputClass} />
      </Field>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label="Ngân hàng" htmlFor="acc-bank">
          <input id="acc-bank" name="bankName" defaultValue={account?.bankName} maxLength={80} placeholder="Vietcombank" className={inputClass} />
        </Field>
        <Field label="Số tài khoản" htmlFor="acc-number" hint="Chỉ gồm chữ số.">
          <input
            id="acc-number"
            name="accountNumber"
            defaultValue={account?.accountNumber}
            maxLength={40}
            inputMode="numeric"
            className={`${inputClass} num`}
          />
        </Field>
      </div>
      <div className="mt-1 flex justify-end gap-2">
        <button type="button" onClick={onDone} className={buttonClass("ghost")}>
          Hủy
        </button>
        <SubmitButton>{account ? "Lưu" : "Thêm tài khoản"}</SubmitButton>
      </div>
    </ActionForm>
  );
}

export function AddAccountButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonClass("primary")}>
        <Plus className="size-4" aria-hidden />
        Thêm tài khoản
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Thêm tài khoản">
        <AccountForm onDone={() => setOpen(false)} />
      </Modal>
    </>
  );
}

export function AccountActions({ account }: { account: PaymentAccount }) {
  const [mode, setMode] = useState<"edit" | "delete" | null>(null);
  const close = () => setMode(null);
  return (
    <div className="-mt-1 -mr-2 flex">
      <button type="button" title="Sửa" onClick={() => setMode("edit")} className="grid size-8 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-fg">
        <Pencil className="size-4" aria-hidden />
        <span className="sr-only">Sửa</span>
      </button>
      <button type="button" title="Xóa" onClick={() => setMode("delete")} className="grid size-8 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-danger">
        <Trash2 className="size-4" aria-hidden />
        <span className="sr-only">Xóa</span>
      </button>
      <Modal open={mode === "edit"} onClose={close} title="Sửa tài khoản">
        <AccountForm account={account} onDone={close} />
      </Modal>
      <Modal open={mode === "delete"} onClose={close} title="Xóa tài khoản?">
        <ActionForm action={deletePaymentAccount} quietSuccess onSuccess={close}>
          <input type="hidden" name="id" value={account.id} />
          <p className="text-sm text-fg-2">
            Xóa <span className="font-medium text-fg">{account.title}</span> ({account.bankName} · {account.accountNumber})?
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={close} className={buttonClass("ghost")}>
              Hủy
            </button>
            <SubmitButton variant="danger">Xóa</SubmitButton>
          </div>
        </ActionForm>
      </Modal>
    </div>
  );
}
