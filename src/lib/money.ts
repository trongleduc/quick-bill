const nf = new Intl.NumberFormat("vi-VN");

export function formatVND(value: number) {
  return `${nf.format(Math.round(value))} đ`;
}

/** Short form for chart labels: 1.250.000 -> 1,25tr ; 55.000 -> 55k */
export function formatShort(value: number) {
  const abs = Math.abs(value);
  if (abs >= 1_000_000) {
    const n = Math.round((value / 1_000_000) * 100) / 100;
    return `${n.toLocaleString("vi-VN")}tr`;
  }
  if (abs >= 1_000) return `${Math.round(value / 1_000).toLocaleString("vi-VN")}k`;
  return nf.format(value);
}

export function formatDigits(value: number | string) {
  const digits = String(value).replace(/\D/g, "");
  if (!digits) return "";
  return nf.format(Number(digits));
}

/**
 * Accepts "55000", "55.000", "55,000", "55k", "1.2tr", "1,5tr", "2m", "1tr2".
 * Returns an integer amount of đồng, or null when it can't be read.
 */
export function parseMoney(input: unknown): number | null {
  if (input === null || input === undefined) return null;
  let s = String(input)
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "")
    .replace(/(vnđ|vnd|đ)$/u, "");
  if (!s) return null;

  // 1tr2 -> 1.2tr ; 2k5 -> 2.5k
  const compact = s.match(/^(\d+)(tr|k|m)(\d+)$/);
  if (compact) s = `${compact[1]}.${compact[3]}${compact[2]}`;

  const unit = s.match(/^(\d+(?:[.,]\d+)?)(k|tr|m)$/);
  if (unit) {
    const n = Number(unit[1].replace(",", "."));
    const mult = unit[2] === "k" ? 1_000 : 1_000_000;
    return Number.isFinite(n) ? Math.round(n * mult) : null;
  }

  if (!/^[\d.,]+$/.test(s)) return null;
  const digits = s.replace(/[.,]/g, "");
  if (!digits) return null;
  const n = Number(digits);
  return Number.isSafeInteger(n) ? n : null;
}
