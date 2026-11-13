"use client";

import { createContext, use, useRef, useState, useTransition, type ComponentProps, type ReactNode } from "react";
import { Check, CircleAlert, LoaderCircle, TriangleAlert } from "lucide-react";
import type { ActionState } from "@/app/actions";
import { buttonClass, cn } from "./ui";

const PendingContext = createContext(false);

type Props = Omit<ComponentProps<"form">, "action" | "onSubmit"> & {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  resetOnSuccess?: boolean;
  onSuccess?: (state: ActionState) => void;
  /** Hide the success message (useful when the form closes itself). */
  quietSuccess?: boolean;
  children: ReactNode;
};

/**
 * Form that calls a server action without React's automatic reset,
 * so a failed submit keeps what the person typed.
 */
export function ActionForm({ action, resetOnSuccess, onSuccess, quietSuccess, children, className, ...rest }: Props) {
  const [state, setState] = useState<ActionState>(null);
  const [pending, startTransition] = useTransition();
  const ref = useRef<HTMLFormElement>(null);

  return (
    <form
      ref={ref}
      className={className}
      noValidate
      // Editing the form after a warning means the person is fixing it: drop the warning.
      onInput={() => state?.warnings && setState(null)}
      onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const fd = new FormData(form, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(async () => {
          const next = await action(state, fd);
          setState(next);
          if (next?.ok) {
            if (resetOnSuccess) form.reset();
            onSuccess?.(next);
          }
        });
      }}
      {...rest}
    >
      <PendingContext value={pending}>
        {children}
        {state?.warnings && <ConfirmWarnings key={state.at} warnings={state.warnings} onCancel={() => setState(null)} />}
      </PendingContext>
      {state?.message && !(quietSuccess && state.ok) && <FormMessage key={state.at} state={state} />}
    </form>
  );
}

/** Shown when the server flags a likely mistake; "Vẫn lưu" resubmits with confirm=1. */
function ConfirmWarnings({ warnings, onCancel }: { warnings: string[]; onCancel: () => void }) {
  return (
    <div role="alert" className="rounded-lg border border-warn-line bg-warn-soft p-3 text-[13px]">
      <p className="flex items-center gap-1.5 font-semibold text-warn">
        <TriangleAlert className="size-4 shrink-0" aria-hidden />
        Kiểm tra lại trước khi lưu
      </p>
      <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-5 text-fg-2">
        {warnings.map((w) => (
          <li key={w}>{w}</li>
        ))}
      </ul>
      <div className="mt-3 flex flex-wrap justify-end gap-2">
        <button type="button" onClick={onCancel} className={buttonClass("ghost", "sm")}>
          Sửa lại
        </button>
        <SubmitButton name="confirm" value="1" size="sm">
          Đúng rồi, vẫn lưu
        </SubmitButton>
      </div>
    </div>
  );
}

export function FormMessage({ state }: { state: NonNullable<ActionState> }) {
  return (
    <p
      role={state.ok ? "status" : "alert"}
      className={cn(
        "mt-3 flex items-start gap-1.5 text-[13px]",
        state.ok ? "text-primary-ink" : "text-danger",
      )}
    >
      {state.ok ? <Check className="mt-px size-4 shrink-0" aria-hidden /> : <CircleAlert className="mt-px size-4 shrink-0" aria-hidden />}
      {state.message}
    </p>
  );
}

export function SubmitButton({
  children,
  variant = "primary",
  size = "md",
  className,
  ...rest
}: ComponentProps<"button"> & { variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "sm" | "md" }) {
  const pending = use(PendingContext);
  return (
    <button type="submit" disabled={pending} aria-disabled={pending} className={buttonClass(variant, size, className)} {...rest}>
      {pending && <LoaderCircle className="size-4 animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
