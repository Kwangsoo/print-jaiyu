import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { cancelOrderAction, reprintOrderAction } from "@/app/account/actions";
import { OrderProgress } from "@/components/order-progress";
import { DetailLine, OrderRequestDialog } from "@/components/order-request-dialog";
import { TrackRefresh } from "@/components/track-refresh";
import { orderStatusLabels } from "@/lib/database";
import {
  canCancel,
  canRequestReprint,
  cancelReasons,
  getAccountOrder,
  reorderHref,
  reprintReasons,
} from "@/lib/account-orders";
import { requireUser } from "@/lib/guard";
import { formatMoney } from "@/lib/product-display";
import { formatTrackTime } from "@/components/track-result";

type PageProps = { params: Promise<{ orderId: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { orderId } = await params;
  return { title: `Order ${orderId.slice(0, 8)}` };
}

export default function AccountOrderPage({ params }: PageProps) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading the order…</p>}>
      <OrderDetail params={params} />
    </Suspense>
  );
}

async function OrderDetail({ params }: PageProps) {
  const user = await requireUser();
  const { orderId } = await params;
  const result = await getAccountOrder(user, orderId);
  if (!result.ok) {
    if (result.missing) notFound();
    return (
      <p role="alert" className="border border-accent/40 bg-paper-raised px-4 py-3 text-sm">
        {result.message}
      </p>
    );
  }

  const order = result.order;
  const item = order.items[0];
  const again = reorderHref(order);

  return (
    <article>
      <TrackRefresh />
      <p className="text-sm font-medium tracking-[0.14em] text-accent uppercase">{orderStatusLabels[order.status]}</p>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-3">
        <h2 className="font-display text-4xl tracking-tight text-ink">{order.orderNumber}</h2>
        <Link href={`/account/orders/${order.id}/receipt`} className="text-sm font-medium text-press">
          View invoice
        </Link>
      </div>
      <p className="mt-2 text-sm text-muted">
        Placed <time dateTime={order.createdAt}>{formatTrackTime(order.createdAt)}</time>
      </p>
      <div className="mt-6">
        <OrderProgress status={order.status} />
      </div>
      <div className="mt-6 flex flex-wrap gap-3">
        {again ? (
          <Link href={again} className="inline-flex h-11 items-center justify-center rounded-full bg-ink px-5 text-sm font-medium text-paper">
            Order again
          </Link>
        ) : (
          <p className="text-sm text-muted">This product is no longer offered, so it cannot be ordered again.</p>
        )}
        {canCancel(order) ? (
          <OrderRequestDialog
            action={cancelOrderAction}
            orderId={order.id}
            title="Cancel this order?"
            trigger="Cancel order"
            confirmLabel="Cancel order"
            reasons={cancelReasons}
          />
        ) : null}
        {canRequestReprint(order) ? (
          <OrderRequestDialog
            action={reprintOrderAction}
            orderId={order.id}
            title="Request a reprint"
            trigger="Request reprint"
            confirmLabel="Send request"
            reasons={reprintReasons}
          />
        ) : null}
      </div>
      {again ? (
        <p className="mt-3 text-sm text-muted">Order again opens the form at today&apos;s price, which may differ from this job.</p>
      ) : null}
      <section className="mt-8 border border-line bg-paper-raised p-5">
        <h3 className="font-display text-2xl text-ink">Piece</h3>
        {item ? (
          <div className="mt-4 flex gap-4">
            {item.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={item.imageUrl} alt="" className="size-20 border border-line object-cover" />
            ) : null}
            <div>
              <p className="font-medium text-ink">{item.title}</p>
              <p className="mt-1 text-sm text-muted">{item.variantLabel}</p>
              <p className="mt-2 text-sm text-ink">
                {item.quantity.toLocaleString("en-US")} × {formatMoney(item.unitPrice)}
              </p>
            </div>
          </div>
        ) : null}
        <dl className="mt-6 grid gap-4 sm:grid-cols-2">
          <DetailLine term="Quoted total">{formatMoney(order.subtotal)}</DetailLine>
          <DetailLine term="Discount">None on this order</DetailLine>
          <DetailLine term="Shipping">Arranged with the shop. Not charged here.</DetailLine>
          <DetailLine term="Tax">Not added on this site.</DetailLine>
          <DetailLine term="Total">{formatMoney(order.total)}</DetailLine>
          <DetailLine term="Payment">
            Card numbers are not stored. The shop confirms payment when the job is accepted.
          </DetailLine>
          <DetailLine term="Tracking">
            <Link href={`/track?code=${encodeURIComponent(order.orderNumber)}`} className="font-medium text-press">
              {order.orderNumber}
            </Link>
          </DetailLine>
        </dl>
        <div className="mt-6">
          <h3 className="text-xs font-medium tracking-[0.14em] text-muted uppercase">Print notes</h3>
          <p className="mt-2 text-sm leading-6 text-ink">{order.notes || "No special printing instructions."}</p>
        </div>
        <div className="mt-6">
          <h3 className="text-xs font-medium tracking-[0.14em] text-muted uppercase">Artwork</h3>
          {order.files.length ? (
            <ul className="mt-2 grid gap-2 text-sm">
              {order.files.map((file) => (
                <li key={file.name}>
                  {file.url ? (
                    <a href={file.url} className="font-medium text-press">
                      {file.name}
                    </a>
                  ) : (
                    file.name
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted">No file is attached.</p>
          )}
          <p className="mt-2 text-xs text-muted">Download links expire after 10 minutes.</p>
        </div>
      </section>
      <section className="mt-8">
        <h3 className="font-display text-2xl text-ink">Status updates</h3>
        <ol className="mt-4 border-l border-line">
          {order.history.map((entry) => (
            <li key={entry.id} className="relative pb-5 pl-6 last:pb-0">
              <span className="absolute top-1.5 -left-1 size-2 rounded-full bg-press" aria-hidden="true" />
              <p className="text-sm font-medium text-ink">{orderStatusLabels[entry.status]}</p>
              <p className="text-xs text-muted">
                <time dateTime={entry.changed_at}>{formatTrackTime(entry.changed_at)}</time>
              </p>
              {entry.note ? <p className="mt-1 text-sm leading-6 text-ink">{entry.note}</p> : null}
            </li>
          ))}
        </ol>
      </section>
    </article>
  );
}
