"use client";

import { useId, useState } from "react";
import { Clock } from "lucide-react";
import { addExpense, updateExpense } from "@/app/actions";
import type { Expense } from "@/lib/data";
import { toVNLocalInput } from "@/lib/month";
import { ActionForm, SubmitButton } from "./action-form";
import { MoneyInput } from "./money-input";
import { Field, buttonClass, cn, inputClass } from "./ui";

type Props = {
  members: { id: number; name: string }[];
  currentUserId: number;
  isAdmin: boolean;
  suggestions?: string[];
  expense?: Expense;
  onDone?: () => void;
  compact?: boolean;
};

export function ExpenseForm({ members, currentUserId, isAdmin, suggestions = [], expense, onDone, compact }: Props) {
  const id = useId();
  const editing = Boolean(expense);
  // null = "right now" (decided on the server at submit time)
  const [time, setTime] = useState<string | null>(expense ? toVNLocalInput(expense.spentAt) : null);

  return (
    <ActionForm
      action={editing ? updateExpense : addExpense}
      resetOnSuccess={!editing}
      quietSuccess={editing}
      onSuccess={() => {
        if (!editing) setTime(null);
        onDone?.();
      }}
      className="flex flex-col gap-3.5"
    >
      {expense && <input type="hidden" name="id" value={expense.id} />}

      <div className={cn("grid gap-3.5", !compact && "sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]")}>
        <Field label="Số tiền" htmlFor={`${id}-amount`}>
          <MoneyInput id={`${id}-amount`} name="amount" placeholder="55.000 hoặc 55k" defaultValue={expense?.amount} />
        </Field>
        <Field label="Chi cho việc gì" htmlFor={`${id}-desc`}>
          <input
            id={`${id}-desc`}
            name="description"
            maxLength={200}
            placeholder="Đổi bình nước, mua gas…"
            defaultValue={expense?.description}
            list={suggestions.length ? `${id}-suggest` : undefined}
            autoComplete="off"
            className={inputClass}
          />
          {suggestions.length > 0 && (
            <datalist id={`${id}-suggest`}>
              {suggestions.map((s) => (
                <option key={s} value={s} />
              ))}
            </datalist>
          )}
        </Field>
      </div>

      <div className={cn("grid gap-3.5", isAdmin && !compact && "sm:grid-cols-2", isAdmin && compact && "grid-cols-1")}>
        {isAdmin && (
          <Field label="Người chi" htmlFor={`${id}-member`}>
            <select
              id={`${id}-member`}
              name="memberId"
              defaultValue={expense?.memberId ?? currentUserId}
              className={inputClass}
            >
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </Field>
        )}

        <Field label="Thời gian" htmlFor={`${id}-time`}>
          {time === null ? (
            <div className="flex h-10 items-center justify-between gap-2 rounded-lg border border-dashed border-line-strong px-3 text-sm">
              <span className="flex items-center gap-2 text-fg-2">
                <Clock className="size-4 text-muted" aria-hidden />
                Lúc bấm lưu
              </span>
              <button
                type="button"
                onClick={() => setTime(toVNLocalInput(new Date()))}
                className="text-[13px] font-medium text-primary-ink hover:underline"
              >
                Đổi
              </button>
            </div>
          ) : (
            <div className="flex gap-2">
              <input
                id={`${id}-time`}
                type="datetime-local"
                name="spentAt"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className={cn(inputClass, "num")}
              />
              {!editing && (
                <button type="button" onClick={() => setTime(null)} className={buttonClass("ghost", "md", "px-3")}>
                  Bây giờ
                </button>
              )}
            </div>
          )}
        </Field>
      </div>

      <div className="flex justify-end gap-2 pt-1">
        {onDone && editing && (
          <button type="button" onClick={onDone} className={buttonClass("ghost")}>
            Hủy
          </button>
        )}
        <SubmitButton className={cn(!editing && compact && "w-full")}>{editing ? "Lưu thay đổi" : "Ghi khoản chi"}</SubmitButton>
      </div>
    </ActionForm>
  );
}
