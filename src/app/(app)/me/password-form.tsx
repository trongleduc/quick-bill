"use client";

import { changePassword } from "@/app/actions";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { Field, inputClass } from "@/components/ui";

export function PasswordForm() {
  return (
    <ActionForm action={changePassword} resetOnSuccess className="flex flex-col gap-3.5 p-4 sm:p-5">
      <Field label="Mật khẩu hiện tại" htmlFor="pw-current">
        <input id="pw-current" name="current" type="password" autoComplete="current-password" className={inputClass} />
      </Field>
      <div className="grid gap-3.5 sm:grid-cols-2">
        <Field label="Mật khẩu mới" htmlFor="pw-next">
          <input id="pw-next" name="next" type="password" autoComplete="new-password" className={inputClass} />
        </Field>
        <Field label="Nhập lại mật khẩu mới" htmlFor="pw-confirm">
          <input id="pw-confirm" name="confirm" type="password" autoComplete="new-password" className={inputClass} />
        </Field>
      </div>
      <div className="flex justify-end">
        <SubmitButton>Đổi mật khẩu</SubmitButton>
      </div>
    </ActionForm>
  );
}
