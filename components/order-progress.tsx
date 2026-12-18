import { orderStatusLabels, orderStatusSequence, type OrderStatus } from "@/lib/database";

export function OrderProgress({ status }: { status: OrderStatus }) {
  if (status === "cancelled") {
    return (
      <p className="border border-ink/15 bg-paper-raised p-4 text-sm text-ink">
        This order was cancelled before production.
      </p>
    );
  }

  const current = orderStatusSequence.indexOf(status);

  return (
    <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
      {orderStatusSequence.map((stage, index) => {
        const state = index < current ? "done" : index === current ? "current" : "upcoming";
        return (
          <li
            key={stage}
            aria-current={state === "current" ? "step" : undefined}
            className={
              state === "current"
                ? "border border-accent bg-paper-raised p-3"
                : state === "done"
                  ? "border border-press/30 bg-paper-raised p-3"
                  : "border border-line bg-paper p-3"
            }
          >
            <p
              className={
                state === "current"
                  ? "text-xs font-medium text-accent"
                  : state === "done"
                    ? "text-xs font-medium text-press"
                    : "text-xs text-muted"
              }
            >
              {String(index + 1).padStart(2, "0")}
              {state === "current" ? " · Now" : state === "done" ? " · Done" : ""}
            </p>
            <p className="mt-1 text-sm font-medium text-ink">{orderStatusLabels[stage]}</p>
          </li>
        );
      })}
    </ol>
  );
}
