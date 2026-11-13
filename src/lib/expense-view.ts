import type { Expense } from "./data";
import { dayKey, formatDay, formatShortDate, formatTime } from "./month";

/** Server-formatted labels, so SSR and hydration always agree. */
export type ExpenseView = Expense & {
  day: string;
  dayLabel: string;
  time: string;
  /** Audit trail shown under the row, e.g. "Trọng ghi hộ · sửa bởi An 14/11 09:12". */
  audit: string | null;
};

export function toExpenseView(e: Expense): ExpenseView {
  const audit = [
    e.createdByName && `${e.createdByName} ghi hộ`,
    e.updatedAt && `sửa${e.updatedByName ? ` bởi ${e.updatedByName}` : ""} ${formatShortDate(e.updatedAt)} ${formatTime(e.updatedAt)}`,
  ]
    .filter(Boolean)
    .join(" · ");
  return {
    ...e,
    day: dayKey(e.spentAt),
    dayLabel: formatDay(e.spentAt),
    time: formatTime(e.spentAt),
    audit: audit || null,
  };
}
