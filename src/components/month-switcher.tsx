"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { isMonth, monthLabel, shiftMonth } from "@/lib/month";
import { cn } from "./ui";

export function MonthSwitcher({ month, basePath, today }: { month: string; basePath: string; today: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const href = (m: string) => (m === today ? basePath : `${basePath}?m=${m}`);
  const arrow =
    "grid size-9 place-items-center rounded-lg text-fg-2 transition-colors hover:bg-surface-2 hover:text-fg";

  return (
    <div className="flex items-center gap-1">
      <div className="flex items-center rounded-xl border border-line bg-surface p-0.5 shadow-card">
        <Link href={href(shiftMonth(month, -1))} className={arrow} scroll={false}>
          <ChevronLeft className="size-4" aria-hidden />
          <span className="sr-only">Tháng trước</span>
        </Link>
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              const el = input.current;
              if (!el) return;
              try {
                el.showPicker();
              } catch {
                el.focus();
              }
            }}
            className="num h-9 min-w-30 rounded-lg px-2 text-sm font-semibold hover:bg-surface-2"
          >
            {monthLabel(month)}
          </button>
          <input
            ref={input}
            type="month"
            aria-label="Chọn tháng"
            value={month}
            onChange={(e) => {
              if (isMonth(e.target.value)) router.push(href(e.target.value), { scroll: false });
            }}
            className="pointer-events-none absolute inset-0 text-base opacity-0"
            tabIndex={-1}
          />
        </div>
        <Link href={href(shiftMonth(month, 1))} className={arrow} scroll={false}>
          <ChevronRight className="size-4" aria-hidden />
          <span className="sr-only">Tháng sau</span>
        </Link>
      </div>
      <Link
        href={basePath}
        className={cn(
          "h-9 rounded-lg px-2.5 text-[13px] font-medium leading-9 text-primary-ink hover:bg-primary-soft",
          month === today && "invisible",
        )}
      >
        Tháng này
      </Link>
    </div>
  );
}
