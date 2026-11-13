import { ArrowDownRight, ArrowUpRight, Droplet, Minus, Zap } from "lucide-react";
import type { TrendPoint } from "@/lib/data";
import { formatShort, formatVND } from "@/lib/money";
import { monthLabel, monthShort } from "@/lib/month";
import { cn } from "./ui";

type Props = {
  kind: "electricity" | "water";
  current: { total: number | null; usage: number | null };
  previous: { total: number | null; usage: number | null };
  month: string;
  prevMonth: string;
  perPerson?: number | null;
  trend?: TrendPoint[];
};

const META = {
  electricity: { label: "Tiền điện", unit: "kWh", Icon: Zap },
  water: { label: "Tiền nước", unit: "m³", Icon: Droplet },
};

const nf = new Intl.NumberFormat("vi-VN", { maximumFractionDigits: 1 });

export function Delta({ now, before, unit }: { now: number | null; before: number | null; unit?: string }) {
  if (now === null || before === null) return <span className="text-muted">Chưa có số tháng trước</span>;
  const diff = now - before;
  const pct = before === 0 ? null : (diff / before) * 100;
  const Icon = diff > 0 ? ArrowUpRight : diff < 0 ? ArrowDownRight : Minus;
  const amount = unit ? `${nf.format(Math.abs(diff))} ${unit}` : formatVND(Math.abs(diff));
  return (
    <span className={cn("inline-flex items-center gap-0.5 font-medium", diff > 0 ? "text-up" : diff < 0 ? "text-down" : "text-muted")}>
      <Icon className="size-3.5" aria-hidden />
      <span className="num">
        {diff === 0 ? "Không đổi" : `${diff > 0 ? "Tăng" : "Giảm"} ${amount}`}
        {pct !== null && diff !== 0 && ` (${nf.format(Math.abs(pct))}%)`}
      </span>
    </span>
  );
}

export function ComparisonCard({ kind, current, previous, month, prevMonth, perPerson, trend }: Props) {
  const { label, unit, Icon } = META[kind];
  return (
    <div className="flex min-w-0 flex-col rounded-xl border border-line bg-surface p-4 shadow-card">
      <div className="flex items-center gap-2 text-[13px] text-muted">
        <Icon className="size-4" aria-hidden />
        {label} · {monthLabel(month)}
      </div>
      <div className="num mt-1.5 text-[22px] font-semibold tracking-tight">
        {current.total === null ? <span className="text-muted">Chưa nhập</span> : formatVND(current.total)}
      </div>
      <div className="mt-1 text-[13px]">
        <Delta now={current.total} before={previous.total} />
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-line pt-3 text-[13px]">
        <div>
          <dt className="text-muted">{monthShort(prevMonth)}</dt>
          <dd className="num font-medium">{previous.total === null ? "—" : formatVND(previous.total)}</dd>
        </div>
        <div>
          <dt className="text-muted">Mỗi người</dt>
          <dd className="num font-medium">{perPerson ? formatVND(perPerson) : "—"}</dd>
        </div>
        <div>
          <dt className="text-muted">Tiêu thụ {monthShort(prevMonth)}</dt>
          <dd className="num font-medium">{previous.usage === null ? "—" : `${nf.format(previous.usage)} ${unit}`}</dd>
        </div>
        <div>
          <dt className="text-muted">Tiêu thụ tháng này</dt>
          <dd className="num font-medium">{current.usage === null ? "—" : `${nf.format(current.usage)} ${unit}`}</dd>
          {current.usage !== null && previous.usage !== null && (
            <dd className="text-xs">
              <Delta now={current.usage} before={previous.usage} unit={unit} />
            </dd>
          )}
        </div>
      </dl>

      {trend && <TrendBars points={trend} month={month} label={label} />}
    </div>
  );
}

function TrendBars({ points, month, label }: { points: TrendPoint[]; month: string; label: string }) {
  const max = Math.max(1, ...points.map((p) => p.total ?? 0));
  return (
    <div className="mt-4 border-t border-line pt-3">
      <p className="mb-2 text-xs text-muted">{label} 6 tháng gần nhất</p>
      <div className="flex h-24 items-end gap-1.5" role="list">
        {points.map((p) => {
          const h = p.total ? Math.max(4, (p.total / max) * 72) : 0;
          const isCurrent = p.month === month;
          return (
            <div
              key={p.month}
              role="listitem"
              tabIndex={0}
              aria-label={`${monthLabel(p.month)}: ${p.total === null ? "chưa có" : formatVND(p.total)}`}
              className="group relative flex h-full flex-1 flex-col items-center justify-end gap-1 outline-none"
            >
              <span
                className={cn(
                  "num pointer-events-none absolute -top-1 z-10 -translate-y-full whitespace-nowrap rounded-md border border-line bg-surface px-2 py-1 text-[11px] font-medium opacity-0 shadow-pop transition-opacity",
                  "group-hover:opacity-100 group-focus-visible:opacity-100",
                )}
              >
                {p.total === null ? "Chưa có" : formatVND(p.total)}
                {p.usage !== null && <span className="text-muted"> · {nf.format(p.usage)}</span>}
              </span>
              <span className="num text-[10px] text-muted">{p.total ? formatShort(p.total) : ""}</span>
              <span
                className="w-full max-w-7 rounded-t-[4px] transition-opacity group-hover:opacity-80"
                style={{ height: h, background: isCurrent ? "var(--bar)" : "var(--bar-dim)" }}
              />
              <span className={cn("num text-[10px]", isCurrent ? "font-semibold text-fg" : "text-muted")}>
                {monthShort(p.month).split("/")[0]}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
