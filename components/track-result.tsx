import { orderStatusLabels } from "@/lib/database";
import { formatMoney, formatTurnaround } from "@/lib/product-display";
import type { TrackedOrder } from "@/lib/track-order";
import { OrderProgress } from "@/components/order-progress";
import { TrackRefresh } from "@/components/track-refresh";

export function TrackResult({ order }: { order: TrackedOrder }) {
  return (
    <section className="mt-10 grid gap-8">
      <TrackRefresh />
      <div>
        <p className="text-sm font-medium tracking-[0.14em] text-accent uppercase">
          {orderStatusLabels[order.status]}
        </p>
        <h2 className="mt-2 font-display text-4xl tracking-tight text-ink">{order.orderCode}</h2>
        <p className="mt-2 text-sm text-muted">
          {order.productName} for {order.customerName}. This page checks again every few seconds.
        </p>
      </div>
      <OrderProgress status={order.status} />
      <div className="grid gap-6 border border-ink/15 bg-paper-raised p-5 sm:p-6 lg:grid-cols-2">
        <dl className="grid gap-4 text-sm">
          <Row term="Piece" value={`${order.productName} · ${order.quantity.toLocaleString("en-US")}`} />
          <Row
            term="Specifications"
            value={order.specifications.length ? order.specifications.join(" · ") : "No extra specifications"}
          />
          <Row term="Estimated total" value={formatMoney(order.total)} />
          {order.turnaroundDays !== null ? (
            <Row term="Turnaround" value={formatTurnaround(order.turnaroundDays)} />
          ) : null}
          {order.notes ? <Row term="Printing instructions" value={order.notes} /> : null}
        </dl>
        <div>
          <h3 className="text-xs font-medium tracking-[0.14em] text-muted uppercase">Artwork</h3>
          {order.files.length ? (
            <ul className="mt-2 grid gap-1 text-sm text-ink">
              {order.files.map((file) => (
                <li key={file}>{file}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted">No file is attached to this order.</p>
          )}
        </div>
      </div>
      <div>
        <h3 className="font-display text-2xl tracking-tight text-ink">Status updates</h3>
        {order.history.length ? (
          <ol className="mt-4 border-l border-line">
            {order.history.map((entry) => (
              <li key={entry.id} className="relative pb-6 pl-6 last:pb-0">
                <span className="absolute top-1.5 -left-1 size-2 rounded-full bg-press" aria-hidden="true" />
                <p className="text-sm font-medium text-ink">{orderStatusLabels[entry.status]}</p>
                <p className="text-xs text-muted">
                  <time dateTime={entry.changed_at}>{formatTrackTime(entry.changed_at)}</time>
                </p>
                {entry.note ? <p className="mt-1 text-sm leading-6 text-ink">{entry.note}</p> : null}
              </li>
            ))}
          </ol>
        ) : (
          <p className="mt-3 text-sm text-muted">No status updates are recorded yet.</p>
        )}
      </div>
    </section>
  );
}

function Row({ term, value }: { term: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-medium tracking-[0.14em] text-muted uppercase">{term}</dt>
      <dd className="mt-1 text-ink">{value}</dd>
    </div>
  );
}

export function formatTrackTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "America/Los_Angeles",
  }).format(date);
}
