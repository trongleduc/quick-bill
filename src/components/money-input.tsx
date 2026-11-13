"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import { formatDigits, formatVND, parseMoney } from "@/lib/money";
import { cn, inputClass } from "./ui";

type Props = Omit<ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "type"> & {
  defaultValue?: number | null;
  /** Controlled usage: value in đồng (null = empty). */
  value?: number | null;
  onValueChange?: (value: number | null) => void;
  showPreview?: boolean;
};

/**
 * Money field that groups digits as you type (55.000) and also accepts
 * shorthand such as 55k, 1.2tr or 1tr2.
 */
export function MoneyInput({ defaultValue, value, onValueChange, showPreview = true, className, ...rest }: Props) {
  const initial = defaultValue ? formatDigits(defaultValue) : "";
  const [text, setText] = useState(value != null ? formatDigits(value) : initial);
  const ref = useRef<HTMLInputElement>(null);
  const controlled = value !== undefined;

  // Keep in sync with a controlled value that changed from outside (e.g. "copy last month").
  const [lastValue, setLastValue] = useState(value);
  if (controlled && value !== lastValue) {
    setLastValue(value);
    if (parseMoney(text) !== value) setText(value != null && value !== 0 ? formatDigits(value) : value === 0 ? "0" : "");
  }

  useEffect(() => {
    const form = ref.current?.form;
    if (!form || controlled) return;
    const onReset = () => setText(initial);
    form.addEventListener("reset", onReset);
    return () => form.removeEventListener("reset", onReset);
  }, [initial, controlled]);

  const parsed = parseMoney(text);
  const isShorthand = /[a-z]/i.test(text);

  return (
    <div className="relative">
      <input
        ref={ref}
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={text}
        onChange={(e) => {
          const raw = e.target.value;
          const next = /^[\d.\s]*$/.test(raw) ? formatDigits(raw) : raw;
          setText(next);
          onValueChange?.(parseMoney(next));
        }}
        className={cn(inputClass, "num pr-8", className)}
        {...rest}
      />
      <span className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center text-sm text-muted">đ</span>
      {showPreview && isShorthand && (
        <p className={cn("mt-1 text-xs num", parsed === null ? "text-danger" : "text-muted")}>
          {parsed === null ? "Chưa đọc được số tiền" : `= ${formatVND(parsed)}`}
        </p>
      )}
    </div>
  );
}
