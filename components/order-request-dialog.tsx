"use client";

import { useActionState, useRef, type ReactNode } from "react";
import { buttonClass, Field, fieldClass, FormMessage, secondaryButtonClass } from "@/components/text-field";

export function OrderRequestDialog({
  action,
  orderId,
  title,
  trigger,
  confirmLabel,
  reasons,
}: {
  action: (state: string, formData: FormData) => Promise<string>;
  orderId: string;
  title: string;
  trigger: string;
  confirmLabel: string;
  reasons: readonly (readonly [string, string])[];
}) {
  const [message, formAction, pending] = useActionState(action, "");
  const dialog = useRef<HTMLDialogElement>(null);

  return (
    <>
      <button type="button" className={secondaryButtonClass} onClick={() => dialog.current?.showModal()}>
        {trigger}
      </button>
      <dialog
        ref={dialog}
        className="w-[min(32rem,calc(100%-2rem))] border border-line bg-paper p-5 text-ink backdrop:bg-ink/40"
      >
        <form action={formAction} className="grid gap-4">
          <input type="hidden" name="orderId" value={orderId} />
          <h2 className="font-display text-2xl tracking-tight">{title}</h2>
          <Field label="Reason" htmlFor={`${orderId}-reason`}>
            <select id={`${orderId}-reason`} name="reason" required className={fieldClass} defaultValue={reasons[0]?.[0]}>
              {reasons.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Details" htmlFor={`${orderId}-detail`}>
            <textarea id={`${orderId}-detail`} name="detail" rows={3} maxLength={300} className={`${fieldClass} h-auto py-2`} />
          </Field>
          <FormMessage message={message} />
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={pending} className={buttonClass}>
              {pending ? "Saving…" : confirmLabel}
            </button>
            <button type="button" className={secondaryButtonClass} onClick={() => dialog.current?.close()}>
              Keep this order
            </button>
          </div>
        </form>
      </dialog>
    </>
  );
}

export function DetailLine({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-[0.14em] text-muted uppercase">{term}</dt>
      <dd className="mt-1 text-sm text-ink">{children}</dd>
    </div>
  );
}
