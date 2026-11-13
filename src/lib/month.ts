export const TZ = "Asia/Ho_Chi_Minh";

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

export function isMonth(value: unknown): value is string {
  return typeof value === "string" && MONTH_RE.test(value);
}

function partsOf(date: Date, opts: Intl.DateTimeFormatOptions) {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TZ, hour12: false, ...opts }).formatToParts(date);
  return (t: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === t)?.value ?? "";
}

/** Current month in Vietnam time, e.g. "2026-11". Call only after a request API (cookies) was read. */
export function currentMonth(now = new Date()) {
  const get = partsOf(now, { year: "numeric", month: "2-digit" });
  return `${get("year")}-${get("month")}`;
}

export function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(month: string) {
  const [y, m] = month.split("-");
  return `Tháng ${Number(m)}/${y}`;
}

export function monthShort(month: string) {
  const [y, m] = month.split("-");
  return `T${Number(m)}/${y.slice(2)}`;
}

export function resolveMonth(raw: string | string[] | undefined) {
  const v = Array.isArray(raw) ? raw[0] : raw;
  return isMonth(v) ? v : currentMonth();
}

/** Month ("YYYY-MM") a timestamp falls in, Vietnam time. */
export function monthOf(d: Date | string) {
  return currentMonth(new Date(d));
}

const dayFmt = new Intl.DateTimeFormat("vi-VN", { timeZone: TZ, weekday: "long", day: "2-digit", month: "2-digit" });
const timeFmt = new Intl.DateTimeFormat("vi-VN", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });
const shortFmt = new Intl.DateTimeFormat("vi-VN", { timeZone: TZ, day: "2-digit", month: "2-digit" });

export function formatDay(d: Date | string) {
  const s = dayFmt.format(new Date(d));
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export function formatTime(d: Date | string) {
  return timeFmt.format(new Date(d));
}
export function formatShortDate(d: Date | string) {
  return shortFmt.format(new Date(d));
}
export function dayKey(d: Date | string) {
  const get = partsOf(new Date(d), { year: "numeric", month: "2-digit", day: "2-digit" });
  return `${get("year")}-${get("month")}-${get("day")}`;
}

/** Adds server-formatted labels to an expense-like row. */
export function withDayLabels<T extends { spentAt: string }>(row: T) {
  return { ...row, day: dayKey(row.spentAt), dayLabel: formatDay(row.spentAt), time: formatTime(row.spentAt) };
}

/** "YYYY-MM-DDTHH:mm" in Vietnam time, for <input type="datetime-local">. */
export function toVNLocalInput(d: Date | string) {
  const get = partsOf(new Date(d), {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
  const hour = get("hour") === "24" ? "00" : get("hour");
  return `${get("year")}-${get("month")}-${get("day")}T${hour}:${get("minute")}`;
}

/** Parse "YYYY-MM-DDTHH:mm" as Vietnam local time (UTC+7, no DST). */
export function fromVNLocalInput(value: string): Date | null {
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const date = new Date(Date.UTC(y, mo - 1, d, h - 7, mi));
  return Number.isNaN(date.getTime()) ? null : date;
}

/** UTC instants bounding a Vietnam-time month: [start, end). */
export function monthRange(month: string) {
  const [y, m] = month.split("-").map(Number);
  return {
    start: new Date(Date.UTC(y, m - 1, 1, -7)),
    end: new Date(Date.UTC(y, m, 1, -7)),
  };
}
