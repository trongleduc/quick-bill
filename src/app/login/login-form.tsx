"use client";

import { useState } from "react";
import { login } from "@/app/actions";
import { ActionForm, SubmitButton } from "@/components/action-form";
import { cn, inputClass } from "@/components/ui";

export function LoginForm({ members }: { members: { id: number; name: string }[] }) {
  const [selected, setSelected] = useState<number | null>(members.length === 1 ? members[0].id : null);

  return (
    <ActionForm action={login} className="flex flex-col gap-5">
      <fieldset>
        <legend className="mb-2 text-[13px] font-medium text-fg-2">Bạn là ai?</legend>
        <div className="grid grid-cols-2 gap-2">
          {members.map((m) => (
            <label
              key={m.id}
              className={cn(
                "flex h-12 cursor-pointer items-center rounded-lg border px-3.5 text-sm font-medium transition-colors",
                "has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-[var(--ring)]",
                selected === m.id
                  ? "border-primary bg-primary-soft text-primary-ink"
                  : "border-line bg-surface hover:border-line-strong",
              )}
            >
              <input
                type="radio"
                name="memberId"
                value={m.id}
                checked={selected === m.id}
                onChange={() => setSelected(m.id)}
                className="sr-only"
              />
              <span className="truncate">{m.name}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="password" className="text-[13px] font-medium text-fg-2">
          Mật khẩu
        </label>
        <input id="password" name="password" type="password" autoComplete="current-password" className={inputClass} />
      </div>

      <SubmitButton className="w-full" disabled={!selected}>
        Vào nhà
      </SubmitButton>
    </ActionForm>
  );
}
