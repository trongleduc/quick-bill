"use client";

import { useState } from "react";
import { KeyRound, Plus, Trash2 } from "lucide-react";
import { addMember, deleteMember, saveCategorySettings, updateMember } from "@/app/actions";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Modal } from "@/components/modal";
import { Field, buttonClass, cn, inputClass } from "@/components/ui";
import type { CategorySetting, Member } from "@/lib/data";

function Check({ name, label, hint, defaultChecked, disabled }: { name: string; label: string; hint?: string; defaultChecked?: boolean; disabled?: boolean }) {
  return (
    <label className={cn("flex items-start gap-2.5 text-sm", disabled && "opacity-55")}>
      <input type="checkbox" name={name} defaultChecked={defaultChecked} disabled={disabled} className="mt-0.5 size-4 accent-[var(--primary)]" />
      <span>
        {label}
        {hint && <span className="block text-[13px] text-muted">{hint}</span>}
      </span>
    </label>
  );
}

export function AddMemberButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} className={buttonClass("primary")}>
        <Plus className="size-4" aria-hidden />
        Thêm thành viên
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title="Thêm thành viên">
        <ActionForm action={addMember} resetOnSuccess className="flex flex-col gap-3.5">
          <Field label="Tên hiển thị" htmlFor="new-name">
            <input id="new-name" name="name" maxLength={40} className={inputClass} autoComplete="off" />
          </Field>
          <Field label="Mật khẩu cấp cho người này" htmlFor="new-pass" hint="Ít nhất 6 ký tự. Người đó có thể tự đổi sau.">
            <input id="new-pass" name="password" type="text" autoComplete="off" className={`${inputClass} font-mono`} />
          </Field>
          <Check name="isAdmin" label="Cho quyền quản trị" />
          <div className="mt-1 flex justify-end gap-2">
            <button type="button" onClick={() => setOpen(false)} className={buttonClass("ghost")}>
              Xong
            </button>
            <SubmitButton>Thêm</SubmitButton>
          </div>
        </ActionForm>
      </Modal>
    </>
  );
}

export function MemberActions({ member, isSelf }: { member: Member; isSelf: boolean }) {
  const [mode, setMode] = useState<"edit" | "delete" | null>(null);
  const close = () => setMode(null);
  return (
    <div className="flex items-center">
      <button type="button" onClick={() => setMode("edit")} className={buttonClass("ghost", "sm")}>
        <KeyRound className="size-3.5" aria-hidden />
        <span className="hidden sm:inline">Sửa</span>
        <span className="sr-only sm:hidden">Sửa {member.name}</span>
      </button>
      {!isSelf && (
        <button
          type="button"
          title="Xóa"
          onClick={() => setMode("delete")}
          className="grid size-8 place-items-center rounded-md text-muted hover:bg-surface-2 hover:text-danger"
        >
          <Trash2 className="size-4" aria-hidden />
          <span className="sr-only">Xóa {member.name}</span>
        </button>
      )}

      <Modal open={mode === "edit"} onClose={close} title={`Sửa ${member.name}`}>
        <ActionForm action={updateMember} quietSuccess onSuccess={close} className="flex flex-col gap-3.5">
          <input type="hidden" name="id" value={member.id} />
          <Field label="Tên hiển thị" htmlFor={`m-name-${member.id}`}>
            <input id={`m-name-${member.id}`} name="name" defaultValue={member.name} maxLength={40} className={inputClass} />
          </Field>
          <Field label="Cấp mật khẩu mới" htmlFor={`m-pass-${member.id}`} hint="Để trống nếu không đổi. Người này sẽ phải đăng nhập lại.">
            <input id={`m-pass-${member.id}`} name="password" type="text" autoComplete="off" className={`${inputClass} font-mono`} />
          </Field>
          <div className="flex flex-col gap-3 rounded-lg bg-surface-2 p-3">
            <Check name="inHouse" label="Ở trong nhà" hint="Được chia tiền nhà." defaultChecked={member.inHouse} />
            {/* Disabled checkboxes aren't submitted, so mirror the value for yourself. */}
            <Check name="isAdmin" label="Quyền quản trị" defaultChecked={member.isAdmin} disabled={isSelf} />
            {isSelf && <input type="hidden" name="isAdmin" value="on" />}
            {!isSelf && (
              <Check name="archived" label="Ẩn tài khoản" hint="Không đăng nhập được, không hiện khi chia tiền. Dữ liệu cũ vẫn giữ." defaultChecked={member.archived} />
            )}
          </div>
          <div className="mt-1 flex justify-end gap-2">
            <button type="button" onClick={close} className={buttonClass("ghost")}>
              Hủy
            </button>
            <SubmitButton>Lưu</SubmitButton>
          </div>
        </ActionForm>
      </Modal>

      <Modal open={mode === "delete"} onClose={close} title={`Xóa ${member.name}?`}>
        <ActionForm action={deleteMember} quietSuccess onSuccess={close}>
          <input type="hidden" name="id" value={member.id} />
          <p className="text-sm text-fg-2">
            Toàn bộ khoản chi, phần tiền nhà và lịch sử thanh toán của <span className="font-medium text-fg">{member.name}</span> sẽ bị xóa
            vĩnh viễn. Nếu người này chỉ chuyển đi, hãy dùng <span className="font-medium text-fg">Ẩn tài khoản</span> để giữ lại lịch sử.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" onClick={close} className={buttonClass("ghost")}>
              Hủy
            </button>
            <SubmitButton variant="danger">Xóa vĩnh viễn</SubmitButton>
          </div>
        </ActionForm>
      </Modal>
    </div>
  );
}

export function CategorySettingsForm({ settings }: { settings: CategorySetting[] }) {
  return (
    <ActionForm action={saveCategorySettings} className="p-4 sm:p-5">
      <ul className="divide-y divide-line rounded-lg border border-line">
        {settings.map((s) => (
          <li key={s.key} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
            <label className="flex items-center gap-2.5 text-sm">
              <input type="checkbox" name={`enabled_${s.key}`} defaultChecked={s.enabled} className="size-4 accent-[var(--primary)]" />
              {s.label}
            </label>
            <select name={`mode_${s.key}`} defaultValue={s.mode} aria-label={`Cách tính ${s.label}`} className={`${inputClass} h-9 w-auto`}>
              <option value="split">Nhập tổng, chia đều</option>
              <option value="individual">Nhập theo từng người</option>
            </select>
          </li>
        ))}
      </ul>
      <p className="mt-2 text-xs text-muted">Bỏ chọn những khoản nhà bạn không có để form nhập gọn hơn.</p>
      <div className="mt-4 flex justify-end">
        <SubmitButton>Lưu cài đặt</SubmitButton>
      </div>
    </ActionForm>
  );
}
