"use client";

import { useActionState } from "react";
import { updateOrderStatus } from "@/app/admin/actions";
import { orderStatusLabels, orderStatusSequence, type OrderStatus } from "@/lib/database";

export function OrderStatusForm({ orderId, status }: { orderId: string; status: OrderStatus }) {
  const [state, action, pending] = useActionState(updateOrderStatus, null);

  return (
    <form action={action} className="grid gap-3">
      <input type="hidden" name="orderId" value={orderId} />
      <label htmlFor="status" className="text-sm font-medium text-ink">
        Move this job
      </label>
      <select
        id="status"
        name="status"
        key={status}
        defaultValue={status}
        className="h-11 w-full border border-line bg-paper px-3 text-sm text-ink outline-none"
      >
        {orderStatusSequence.map((stage) => (
          <option key={stage} value={stage}>
            {orderStatusLabels[stage]}
          </option>
        ))}
        <option value="cancelled">{orderStatusLabels.cancelled}</option>
      </select>
      <label htmlFor="note" className="text-sm font-medium text-ink">
        Note for this change
      </label>
      <textarea
        id="note"
        name="note"
        rows={3}
        maxLength={500}
        placeholder="Optional. Saved on the new history entry."
        className="w-full border border-line bg-paper px-3 py-2 text-sm text-ink outline-none"
      />
      <button
        type="submit"
        disabled={pending}
        className="inline-flex h-11 items-center justify-center rounded-full bg-ink px-5 text-sm font-medium text-paper hover:bg-press disabled:opacity-50"
      >
        {pending ? "Saving…" : "Update status"}
      </button>
      {state?.message ? <p className="text-sm text-ink">{state.message}</p> : null}
    </form>
  );
}
