"use client";

import { useState } from "react";
import { formatShort, formatVND } from "@/lib/money";
import { cn } from "./ui";

export type DonutSlice = {
  id: number;
  name: string;
  color: string;
  total: number;
  items: { id: number; description: string; amount: number; when: string }[];
};

const W = 380;
const H = 250;
const CX = W / 2;
const CY = H / 2;
const R1 = 84;
const R0 = 58;
const LABEL_GAP = 30;

const pt = (r: number, a: number) => [CX + r * Math.cos(a), CY + r * Math.sin(a)] as const;

function segment(a0: number, a1: number) {
  const large = a1 - a0 > Math.PI ? 1 : 0;
  const [x0, y0] = pt(R1, a0);
  const [x1, y1] = pt(R1, a1);
  const [x2, y2] = pt(R0, a1);
  const [x3, y3] = pt(R0, a0);
  return `M${x0} ${y0}A${R1} ${R1} 0 ${large} 1 ${x1} ${y1}L${x2} ${y2}A${R0} ${R0} 0 ${large} 0 ${x3} ${y3}Z`;
}

/** Clockwise from 12 o'clock. */
function layoutArcs(data: DonutSlice[], total: number) {
  const out = [];
  let angle = -Math.PI / 2;
  for (const s of data) {
    const sweep = (s.total / total) * Math.PI * 2;
    out.push({ ...s, a0: angle, a1: angle + sweep, mid: angle + sweep / 2, share: s.total / total });
    angle += sweep;
  }
  return out;
}

type Label = { id: number; side: 1 | -1; ax: number; ay: number; ex: number; y: number };

/** Keeps labels on each side at least LABEL_GAP apart and inside the canvas. */
function placeLabels(raw: Label[]) {
  for (const side of [1, -1] as const) {
    const list = raw.filter((l) => l.side === side).sort((a, b) => a.y - b.y);
    for (let i = 1; i < list.length; i++) list[i].y = Math.max(list[i].y, list[i - 1].y + LABEL_GAP);
    const overflow = (list.at(-1)?.y ?? 0) - (H - 16);
    if (overflow > 0) list.forEach((l) => (l.y -= overflow));
    for (let i = 0; i < list.length; i++) list[i].y = Math.max(list[i].y, 16 + i * LABEL_GAP);
  }
  return raw;
}

export function ExpenseDonut({ slices, total }: { slices: DonutSlice[]; total: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const active = hover ?? selected;
  const data = slices.filter((s) => s.total > 0);

  if (total <= 0 || data.length === 0) {
    return (
      <div className="grid h-56 place-items-center text-sm text-muted">Tháng này chưa có khoản chi nào để vẽ biểu đồ.</div>
    );
  }

  const arcs = layoutArcs(data, total);

  const labels = placeLabels(
    arcs
      .filter((a) => a.share >= 0.04)
      .map((a) => {
        const [ax, ay] = pt(R1 + 3, a.mid);
        const [ex, ey] = pt(R1 + 16, a.mid);
        const side: 1 | -1 = Math.cos(a.mid) >= 0 ? 1 : -1;
        return { id: a.id, side, ax, ay, ex, y: ey };
      }),
  );
  const activeSlice = arcs.find((a) => a.id === active);

  return (
    <div className="@container">
    <div className="flex flex-col gap-4 @3xl:flex-row @3xl:items-start @3xl:gap-6">
      <div className="mx-auto w-full max-w-[440px] @3xl:mx-0 @3xl:flex-1">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-auto w-full touch-manipulation select-none"
          role="img"
          aria-label={`Biểu đồ chi tiêu theo người, tổng ${formatVND(total)}`}
          onPointerLeave={() => setHover(null)}
        >
          {arcs.map((a) => {
            const isActive = active === a.id;
            const [dx, dy] = isActive ? [Math.cos(a.mid) * 5, Math.sin(a.mid) * 5] : [0, 0];
            const full = a.a1 - a.a0 >= Math.PI * 2 - 1e-6;
            const d = full
              ? `${segment(a.a0, a.a0 + Math.PI)}${segment(a.a0 + Math.PI, a.a1 - 1e-4)}`
              : segment(a.a0, a.a1);
            return (
              <path
                key={a.id}
                d={d}
                fill={a.color}
                stroke="var(--surface)"
                strokeWidth={2}
                strokeLinejoin="round"
                transform={`translate(${dx} ${dy})`}
                opacity={active !== null && !isActive ? 0.35 : 1}
                className="cursor-pointer transition-[opacity,transform] duration-150"
                onPointerEnter={(e) => e.pointerType === "mouse" && setHover(a.id)}
                onClick={() => setSelected((cur) => (cur === a.id ? null : a.id))}
              >
                <title>{`${a.name}: ${formatVND(a.total)} (${Math.round(a.share * 100)}%)`}</title>
              </path>
            );
          })}

          {labels.map((l) => {
            const a = arcs.find((x) => x.id === l.id)!;
            const tx = CX + l.side * (R1 + 34);
            const anchor = l.side === 1 ? "start" : "end";
            const dim = active !== null && active !== l.id;
            return (
              <g key={l.id} opacity={dim ? 0.35 : 1} className="pointer-events-none transition-opacity">
                <polyline
                  points={`${l.ax},${l.ay} ${l.ex},${l.y} ${tx - l.side * 4},${l.y}`}
                  fill="none"
                  stroke="var(--line-strong)"
                  strokeWidth={1}
                />
                <text x={tx} y={l.y - 3} textAnchor={anchor} fontSize={11} fill="var(--muted)">
                  {a.name.length > 11 ? `${a.name.slice(0, 10)}…` : a.name}
                </text>
                <text x={tx} y={l.y + 11} textAnchor={anchor} fontSize={12.5} fontWeight={600} fill="var(--fg)" className="num">
                  {formatShort(a.total)} · {Math.round(a.share * 100)}%
                </text>
              </g>
            );
          })}

          <text x={CX} y={CY - 6} textAnchor="middle" fontSize={11} fill="var(--muted)">
            {activeSlice ? activeSlice.name : "Tổng chi"}
          </text>
          <text x={CX} y={CY + 13} textAnchor="middle" fontSize={15} fontWeight={600} fill="var(--fg)" className="num">
            {formatShort(activeSlice ? activeSlice.total : total)}
          </text>
        </svg>
      </div>

      <div className="min-w-0 @3xl:w-[46%]">
        <ul className="flex flex-col gap-0.5">
          {arcs.map((a) => (
            <li key={a.id}>
              <button
                type="button"
                aria-pressed={selected === a.id}
                onClick={() => setSelected((cur) => (cur === a.id ? null : a.id))}
                onPointerEnter={(e) => e.pointerType === "mouse" && setHover(a.id)}
                onPointerLeave={() => setHover(null)}
                className={cn(
                  "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm transition-colors",
                  active === a.id ? "bg-surface-2" : "hover:bg-surface-2",
                )}
              >
                <span className="size-2.5 shrink-0 rounded-sm" style={{ background: a.color }} aria-hidden />
                <span className="min-w-0 flex-1 truncate font-medium">{a.name}</span>
                <span className="shrink-0 whitespace-nowrap text-xs text-muted">{a.items.length} khoản</span>
                <span className="num shrink-0 whitespace-nowrap text-right font-semibold sm:w-28">{formatVND(a.total)}</span>
                <span className="num w-9 shrink-0 text-right text-xs text-muted">{Math.round(a.share * 100)}%</span>
              </button>
            </li>
          ))}
        </ul>

        {activeSlice && (
          <div className="mt-3 rounded-lg border border-line bg-surface-2/60 p-3">
            <p className="mb-2 text-xs font-medium text-muted">{activeSlice.name} đã chi</p>
            <ul className="flex flex-col gap-1.5 text-[13px]">
              {activeSlice.items.slice(0, 6).map((it) => (
                <li key={it.id} className="flex items-baseline gap-2">
                  <span className="min-w-0 flex-1 truncate">{it.description}</span>
                  <span className="num shrink-0 text-xs text-muted">{it.when}</span>
                  <span className="num w-24 shrink-0 text-right font-medium">{formatVND(it.amount)}</span>
                </li>
              ))}
            </ul>
            {activeSlice.items.length > 6 && (
              <p className="mt-2 text-xs text-muted">và {activeSlice.items.length - 6} khoản khác, xem danh sách bên dưới.</p>
            )}
          </div>
        )}
      </div>
    </div>
    </div>
  );
}
