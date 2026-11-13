"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CopyPlus, LoaderCircle } from "lucide-react";
import { saveBills, type ActionState, type BillInput } from "@/app/actions";
import { FormMessage } from "@/components/action-form";
import { MoneyInput } from "@/components/money-input";
import { buttonClass, cn, inputClass } from "@/components/ui";
import { splitEvenly, type BillMode, type CategoryKey } from "@/lib/categories";
import type { BillMonth, CategorySetting } from "@/lib/data";
import { formatVND } from "@/lib/money";
import { currentMonth, monthLabel, shiftMonth } from "@/lib/month";

type Person = { id: number; name: string; inHouse: boolean };

type Row = {
  key: CategoryKey;
  label: string;
  usageUnit?: string;
  mode: BillMode;
  total: number | null;
  usage: string;
  participants: number[];
  amounts: Record<number, number | null>;
};

function buildRows(settings: CategorySetting[], source: BillMonth, people: Person[], keepUsage = true): Row[] {
  const defaultPeople = people.filter((p) => p.inHouse).map((p) => p.id);
  return settings
    .filter((s) => s.enabled || source.entries[s.key])
    .map((s) => {
      const e = source.entries[s.key];
      const ids = e ? Object.keys(e.shares).map(Number) : [];
      return {
        key: s.key,
        label: s.label,
        usageUnit: s.usageUnit,
        mode: e?.mode ?? s.mode,
        total: e?.mode === "split" ? e.total : null,
        usage: keepUsage && e?.usage != null ? String(e.usage) : "",
        participants: e?.mode === "split" ? ids : defaultPeople,
        amounts: e?.mode === "individual" ? { ...e.shares } : {},
      };
    });
}

function rowShares(row: Row, people: Person[]): Map<number, number> {
  const out = new Map<number, number>();
  if (row.mode === "split") {
    const ids = people.map((p) => p.id).filter((id) => row.participants.includes(id));
    splitEvenly(row.total ?? 0, ids.length).forEach((v, i) => out.set(ids[i], v));
  } else {
    for (const p of people) out.set(p.id, row.amounts[p.id] ?? 0);
  }
  return out;
}

export function BillEditor({
  month,
  members,
  settings,
  bill,
  prevBill,
}: {
  month: string;
  members: Person[];
  settings: CategorySetting[];
  bill: BillMonth;
  prevBill: BillMonth;
}) {
  const router = useRouter();
  const [rows, setRows] = useState<Row[]>(() => buildRows(settings, bill, members));
  const [state, setState] = useState<ActionState>(null);
  const [pending, startTransition] = useTransition();
  const [showPeople, setShowPeople] = useState(false);
  const hasPrev = Object.keys(prevBill.entries).length > 0;

  const update = (key: CategoryKey, patch: Partial<Row>) =>
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));

  const perPerson = new Map<number, number>(members.map((m) => [m.id, 0]));
  let grand = 0;
  for (const r of rows) {
    for (const [id, v] of rowShares(r, members)) {
      perPerson.set(id, (perPerson.get(id) ?? 0) + v);
      grand += v;
    }
  }

  const submit = () => {
    const inputs: BillInput[] = rows.map((r) => {
      const usage = r.usage.trim() === "" ? null : Number(r.usage.replace(",", "."));
      return {
        category: r.key,
        mode: r.mode,
        total: r.total ?? 0,
        usage: usage !== null && Number.isFinite(usage) ? usage : null,
        participants: r.participants,
        amounts: Object.fromEntries(Object.entries(r.amounts).map(([k, v]) => [k, v ?? 0])),
      };
    });
    startTransition(async () => {
      const res = await saveBills(month, inputs);
      setState(res);
      if (res?.ok) router.push(month === currentMonth() ? "/bills" : `/bills?m=${month}`);
    });
  };

  return (
    <div className="flex flex-col gap-4">
      {hasPrev && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-line-strong px-4 py-3 text-sm">
          <span className="text-fg-2">Các khoản thường giống tháng trước? Lấy số liệu {monthLabel(shiftMonth(month, -1)).toLowerCase()} rồi sửa lại.</span>
          <button
            type="button"
            className={buttonClass("secondary", "sm")}
            onClick={() => setRows(buildRows(settings, prevBill, members, false))}
          >
            <CopyPlus className="size-4" aria-hidden />
            Lấy từ tháng trước
          </button>
        </div>
      )}

      {rows.map((r) => {
        const shares = rowShares(r, members);
        const rowTotal = [...shares.values()].reduce((a, b) => a + b, 0);
        return (
          <section key={r.key} className="rounded-xl border border-line bg-surface shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 sm:px-5">
              <div>
                <h2 className="text-[15px] font-semibold">{r.label}</h2>
                <p className="num text-xs text-muted">{rowTotal ? `Tổng ${formatVND(rowTotal)}` : "Để trống nếu tháng này không có"}</p>
              </div>
              <div role="radiogroup" aria-label={`Cách tính ${r.label}`} className="inline-flex rounded-lg bg-surface-2 p-0.5 text-[13px]">
                {(["split", "individual"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    role="radio"
                    aria-checked={r.mode === m}
                    onClick={() => update(r.key, { mode: m })}
                    className={cn(
                      "h-8 rounded-md px-3 font-medium transition-colors",
                      r.mode === m ? "bg-surface text-fg shadow-card" : "text-muted hover:text-fg",
                    )}
                  >
                    {m === "split" ? "Chia đều" : "Theo từng người"}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex flex-col gap-4 p-4 sm:p-5">
              {r.mode === "split" ? (
                <>
                  <div className={cn("grid gap-3", r.usageUnit && "sm:grid-cols-2")}>
                    <label className="flex flex-col gap-1.5">
                      <span className="text-[13px] font-medium text-fg-2">Tổng tiền</span>
                      <MoneyInput value={r.total} onValueChange={(v) => update(r.key, { total: v })} placeholder="0" />
                    </label>
                    {r.usageUnit && <UsageInput row={r} onChange={(usage) => update(r.key, { usage })} />}
                  </div>
                  <div>
                    <div className="mb-2 flex items-center justify-between text-[13px]">
                      <span className="font-medium text-fg-2">Chia cho</span>
                      <span className="num text-muted">
                        {r.participants.length > 0 && r.total
                          ? `≈ ${formatVND(Math.floor(r.total / r.participants.length))} / người`
                          : `${r.participants.length} người`}
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {members.map((p) => {
                        const on = r.participants.includes(p.id);
                        return (
                          <label
                            key={p.id}
                            className={cn(
                              "inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg border px-3 text-sm transition-colors",
                              "has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-[var(--ring)]",
                              on ? "border-primary bg-primary-soft text-primary-ink" : "border-line text-fg-2 hover:border-line-strong",
                            )}
                          >
                            <input
                              type="checkbox"
                              className="sr-only"
                              checked={on}
                              onChange={() =>
                                update(r.key, {
                                  participants: on ? r.participants.filter((id) => id !== p.id) : [...r.participants, p.id],
                                })
                              }
                            />
                            {p.name}
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {members.map((p) => (
                      <label key={p.id} className="flex flex-col gap-1.5">
                        <span className="text-[13px] font-medium text-fg-2">{p.name}</span>
                        <MoneyInput
                          value={r.amounts[p.id] ?? null}
                          onValueChange={(v) => update(r.key, { amounts: { ...r.amounts, [p.id]: v } })}
                          placeholder="0"
                        />
                      </label>
                    ))}
                  </div>
                  {r.usageUnit && (
                    <div className="sm:max-w-[50%]">
                      <UsageInput row={r} onChange={(usage) => update(r.key, { usage })} />
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
        );
      })}

      <section className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-10 rounded-xl border border-line bg-surface/95 shadow-pop backdrop-blur lg:bottom-4">
        <div className="flex items-center justify-between gap-3 px-4 py-3 sm:px-5">
          <button type="button" aria-expanded={showPeople} onClick={() => setShowPeople((v) => !v)} className="min-w-0 text-left text-sm">
            <span className="text-muted">Tổng cả nhà </span>
            <span className="num font-semibold">{formatVND(grand)}</span>
            <span className="block text-[13px] text-primary-ink sm:ml-2 sm:inline">
              {showPeople ? "Ẩn từng người" : "Xem từng người"}
            </span>
          </button>
          <button type="button" disabled={pending} onClick={submit} className={buttonClass("primary")}>
            {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
            Lưu tiền nhà
          </button>
        </div>
        {showPeople && (
          <ul className="grid gap-x-6 border-t border-line px-4 py-3 text-[13px] sm:grid-cols-2 sm:px-5">
            {members.map((m) => (
              <li key={m.id} className="flex justify-between py-1">
                <span className="text-fg-2">{m.name}</span>
                <span className="num font-medium">{formatVND(perPerson.get(m.id) ?? 0)}</span>
              </li>
            ))}
          </ul>
        )}
        {state && !state.ok && (
          <div className="px-4 pb-3 sm:px-5">
            <FormMessage state={state} />
          </div>
        )}
      </section>
    </div>
  );
}

function UsageInput({ row, onChange }: { row: Row; onChange: (v: string) => void }) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-[13px] font-medium text-fg-2">
        Số {row.usageUnit} tiêu thụ <span className="font-normal text-muted">(không bắt buộc)</span>
      </span>
      <div className="relative">
        <input
          inputMode="decimal"
          value={row.usage}
          onChange={(e) => onChange(e.target.value.replace(/[^\d.,]/g, ""))}
          placeholder="0"
          className={cn(inputClass, "num pr-12")}
        />
        <span className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-sm text-muted">{row.usageUnit}</span>
      </div>
    </label>
  );
}
