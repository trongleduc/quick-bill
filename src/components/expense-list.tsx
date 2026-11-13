"use client";

import { useState } from "react";
import { Pencil, Trash2 } from "lucide-react";
import { deleteExpense } from "@/app/actions";
import type { Expense } from "@/lib/data";
import { formatVND } from "@/lib/money";
import { ActionForm, SubmitButton } from "./action-form";
import { ExpenseForm } from "./expense-form";
import { Modal } from "./modal";
import { Avatar, Empty, buttonClass, cn } from "./ui";

/** Labels are formatted on the server so SSR and hydration always agree. */
export type ExpenseView = Expense & { day: string; dayLabel: string; time: string };

type Props = {
  expenses: ExpenseView[];
  members: { id: number; name: string; color: string }[];
  currentUserId: number;
  isAdmin: boolean;
  suggestions?: string[];
  filterable?: boolean;
};

export function ExpenseList({ expenses, members, currentUserId, isAdmin, suggestions, filterable = true }: Props) {
  const [who, setWho] = useState<number | null>(null);
  const [editing, setEditing] = useState<Expense | null>(null);
  const [removing, setRemoving] = useState<Expense | null>(null);
  const colors = new Map(members.map((m) => [m.id, m.color]));

  const visible = who === null ? expenses : expenses.filter((e) => e.memberId === who);
  const groups: { key: string; label: string; total: number; items: ExpenseView[] }[] = [];
  for (const e of visible) {
    let g = groups.at(-1);
    if (!g || g.key !== e.day) groups.push((g = { key: e.day, label: e.dayLabel, total: 0, items: [] }));
    g.items.push(e);
    g.total += e.amount;
  }
  const spenders = members.filter((m) => expenses.some((e) => e.memberId === m.id));

  return (
    <div>
      {filterable && spenders.length > 1 && (
        <div className="flex gap-1.5 overflow-x-auto border-b border-line px-4 py-2.5 sm:px-5" role="group" aria-label="Lọc theo người">
          <Chip active={who === null} onClick={() => setWho(null)}>
            Tất cả
          </Chip>
          {spenders.map((m) => (
            <Chip key={m.id} active={who === m.id} onClick={() => setWho(m.id)}>
              <span className="size-2 rounded-full" style={{ background: m.color }} aria-hidden />
              {m.name}
            </Chip>
          ))}
        </div>
      )}

      {groups.length === 0 ? (
        <Empty title="Chưa có khoản chi nào">Các khoản bạn ghi cho việc chung sẽ hiện ở đây.</Empty>
      ) : (
        <div>
          {groups.map((g) => (
            <section key={g.key}>
              <div className="sticky top-14 z-[1] flex items-center justify-between bg-surface-2/95 px-4 py-1.5 text-xs text-muted backdrop-blur sm:px-5 lg:top-0">
                <span className="font-medium">{g.label}</span>
                <span className="num">{formatVND(g.total)}</span>
              </div>
              <ul className="divide-y divide-line">
                {g.items.map((e) => {
                  const canEdit = isAdmin || e.memberId === currentUserId;
                  return (
                    <li key={e.id} className="group flex items-center gap-3 px-4 py-3 sm:px-5">
                      <Avatar name={e.memberName} color={colors.get(e.memberId)} size={32} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium">{e.description}</p>
                        <p className="text-xs text-muted">
                          {e.memberName} · <span className="num">{e.time}</span>
                        </p>
                      </div>
                      <span className="num text-sm font-semibold">{formatVND(e.amount)}</span>
                      {canEdit && (
                        <div className="-mr-2 flex sm:opacity-0 sm:transition-opacity sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                          <IconButton label="Sửa" onClick={() => setEditing(e)}>
                            <Pencil className="size-4" aria-hidden />
                          </IconButton>
                          <IconButton label="Xóa" onClick={() => setRemoving(e)} danger>
                            <Trash2 className="size-4" aria-hidden />
                          </IconButton>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title="Sửa khoản chi">
        {editing && (
          <ExpenseForm
            key={editing.id}
            expense={editing}
            members={members}
            currentUserId={currentUserId}
            isAdmin={isAdmin}
            suggestions={suggestions}
            onDone={() => setEditing(null)}
            compact
          />
        )}
      </Modal>

      <Modal open={removing !== null} onClose={() => setRemoving(null)} title="Xóa khoản chi?">
        {removing && (
          <ActionForm action={deleteExpense} quietSuccess onSuccess={() => setRemoving(null)}>
            <input type="hidden" name="id" value={removing.id} />
            <p className="text-sm text-fg-2">
              <span className="font-medium text-fg">{removing.description}</span> ·{" "}
              <span className="num">{formatVND(removing.amount)}</span> của {removing.memberName}. Không thể hoàn tác.
            </p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" onClick={() => setRemoving(null)} className={buttonClass("ghost")}>
                Hủy
              </button>
              <SubmitButton variant="danger">Xóa</SubmitButton>
            </div>
          </ActionForm>
        )}
      </Modal>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex h-7 shrink-0 items-center gap-1.5 rounded-md px-2.5 text-[13px] font-medium transition-colors",
        active ? "bg-fg text-bg" : "bg-surface-2 text-fg-2 hover:text-fg",
      )}
    >
      {children}
    </button>
  );
}

function IconButton({
  label,
  onClick,
  danger,
  children,
}: {
  label: string;
  onClick: () => void;
  danger?: boolean;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      className={cn(
        "grid size-8 place-items-center rounded-md text-muted transition-colors hover:bg-surface-2",
        danger ? "hover:text-danger" : "hover:text-fg",
      )}
    >
      {children}
      <span className="sr-only">{label}</span>
    </button>
  );
}
