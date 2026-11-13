export type BillMode = "split" | "individual";

export type CategoryKey = "rent" | "electricity" | "water" | "motorbike" | "trash" | "service" | "living";

export type CategoryDef = {
  key: CategoryKey;
  label: string;
  defaultMode: BillMode;
  usageUnit?: string;
};

export const CATEGORIES: CategoryDef[] = [
  { key: "rent", label: "Tiền thuê nhà", defaultMode: "split" },
  { key: "electricity", label: "Tiền điện", defaultMode: "split", usageUnit: "kWh" },
  { key: "water", label: "Tiền nước", defaultMode: "split", usageUnit: "m³" },
  { key: "motorbike", label: "Gửi xe máy", defaultMode: "individual" },
  { key: "trash", label: "Tiền rác", defaultMode: "split" },
  { key: "service", label: "Phí dịch vụ", defaultMode: "split" },
  { key: "living", label: "Sinh hoạt phí", defaultMode: "split" },
];

export const CATEGORY_KEYS = CATEGORIES.map((c) => c.key);

export function categoryDef(key: string) {
  return CATEGORIES.find((c) => c.key === key);
}

export function isCategory(key: unknown): key is CategoryKey {
  return typeof key === "string" && (CATEGORY_KEYS as string[]).includes(key);
}

/** Split an integer total across n people; leftover đồng go to the first people. */
export function splitEvenly(total: number, n: number): number[] {
  if (n <= 0) return [];
  const base = Math.floor(total / n);
  const rest = total - base * n;
  return Array.from({ length: n }, (_, i) => base + (i < rest ? 1 : 0));
}
