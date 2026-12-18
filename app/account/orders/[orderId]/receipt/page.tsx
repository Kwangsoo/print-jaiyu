import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { PrintButton } from "@/components/print-button";
import { orderStatusLabels } from "@/lib/database";
import { getAccountOrder } from "@/lib/account-orders";
import { requireUser } from "@/lib/guard";
import { shop } from "@/lib/site";
import { formatMoney } from "@/lib/product-display";
import { formatTrackTime } from "@/components/track-result";

type PageProps = { params: Promise<{ orderId: string }> };

export const metadata: Metadata = {
  title: "Invoice",
  description: "Printable order summary from Jaiyu Printing Shop.",
};

export default function ReceiptPage({ params }: PageProps) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading the invoice…</p>}>
      <Receipt params={params} />
    </Suspense>
  );
}

async function Receipt({ params }: PageProps) {
  const user = await requireUser();
  const { orderId } = await params;
  const result = await getAccountOrder(user, orderId);
  if (!result.ok) {
    if (result.missing) notFound();
    return <p className="text-sm text-ink">{result.message}</p>;
  }

  const order = result.order;
  const item = order.items[0];
  const shipping = user.addresses.find((address) => address.isDefaultShipping);

  return (
    <article className="bg-paper-raised p-5 sm:p-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-display text-3xl text-ink">{shop.name}</p>
          <p className="mt-1 text-sm text-muted">{shop.domain}</p>
        </div>
        <div className="text-sm text-ink">
          <p className="font-medium">Invoice {order.orderNumber}</p>
          <p>{order.createdAt ? formatTrackTime(order.createdAt) : ""}</p>
          <p>{orderStatusLabels[order.status]}</p>
        </div>
      </div>
      <div className="mt-8 grid gap-6 sm:grid-cols-2">
        <div>
          <h2 className="text-xs font-medium tracking-[0.14em] text-muted uppercase">Bill to</h2>
          <p className="mt-2 text-sm text-ink">{user.name}</p>
          <p className="text-sm text-ink">{user.email}</p>
          {user.phone ? <p className="text-sm text-ink">{user.phone}</p> : null}
        </div>
        <div>
          <h2 className="text-xs font-medium tracking-[0.14em] text-muted uppercase">Ship to</h2>
          {shipping ? (
            <p className="mt-2 text-sm leading-6 text-ink">
              {shipping.fullName}
              <br />
              {shipping.line1}
              {shipping.line2 ? <><br />{shipping.line2}</> : null}
              <br />
              {shipping.city}, {shipping.state} {shipping.postalCode}
            </p>
          ) : (
            <p className="mt-2 text-sm text-muted">Pickup or delivery is confirmed by the shop. No default shipping address is saved.</p>
          )}
        </div>
      </div>
      <table className="mt-8 w-full text-left text-sm">
        <thead>
          <tr className="border-b border-line text-xs tracking-[0.14em] text-muted uppercase">
            <th className="py-2 font-medium">Piece</th>
            <th className="py-2 font-medium">Qty</th>
            <th className="py-2 text-right font-medium">Amount</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-line">
            <td className="py-3">
              <p className="text-ink">{item?.title}</p>
              <p className="text-muted">{item?.variantLabel}</p>
            </td>
            <td className="py-3">{item?.quantity.toLocaleString("en-US")}</td>
            <td className="py-3 text-right">{formatMoney(order.total)}</td>
          </tr>
        </tbody>
      </table>
      <dl className="mt-4 grid gap-1 text-sm sm:ml-auto sm:max-w-xs">
        <div className="flex justify-between gap-4"><dt>Quoted total</dt><dd>{formatMoney(order.subtotal)}</dd></div>
        <div className="flex justify-between gap-4"><dt>Discount</dt><dd>{formatMoney(order.discount)}</dd></div>
        <div className="flex justify-between gap-4"><dt>Shipping</dt><dd>{formatMoney(order.shippingCost)}</dd></div>
        <div className="flex justify-between gap-4"><dt>Tax</dt><dd>{formatMoney(order.tax)}</dd></div>
        <div className="flex justify-between gap-4 font-medium"><dt>Total</dt><dd>{formatMoney(order.total)}</dd></div>
      </dl>
      <p className="mt-6 text-sm leading-6 text-muted">
        This summary is the shop&apos;s quote. Card numbers are not stored, and payment is confirmed with the shop.
        Shipping shown as {formatMoney(0)} means it was not added on the website.
      </p>
      <div className="mt-6 flex flex-wrap gap-3 print:hidden">
        <PrintButton />
        <Link href={`/account/orders/${order.id}`} className="inline-flex h-11 items-center text-sm font-medium text-press">
          Back to the order
        </Link>
      </div>
    </article>
  );
}
