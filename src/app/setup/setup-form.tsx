"use client";

import { setupAdmin } from "@/app/actions";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field, inputClass } from "@/components/ui";

export function SetupForm() {
  return (
    <ActionForm action={setupAdmin} className="flex flex-col gap-4">
      <Field label="Tên của bạn" htmlFor="name">
        <input id="name" name="name" maxLength={40} autoComplete="nickname" className={inputClass} />
      </Field>
      <Field label="Mật khẩu" htmlFor="password" hint="Ít nhất 6 ký tự.">
        <input id="password" name="password" type="password" autoComplete="new-password" className={inputClass} />
      </Field>
      <label className="flex items-start gap-2.5 text-sm">
        <input type="checkbox" name="inHouse" defaultChecked className="mt-0.5 size-4 accent-[var(--primary)]" />
        <span>
          Tôi cũng ở trong nhà
          <span className="block text-[13px] text-muted">Bỏ chọn nếu bạn chỉ quản lý, không chia tiền nhà.</span>
        </span>
      </label>
      <SubmitButton className="mt-1 w-full">Tạo và bắt đầu</SubmitButton>
    </ActionForm>
  );
}
