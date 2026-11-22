import Link from "next/link";
import { formatMoney } from "@/lib/product-display";

export function OrderConfirmation({
  orderCode,
  productName,
  quantity,
  total,
  turnaround,
  readyDate,
  details,
  files,
}: {
  orderCode: string;
  productName: string;
  quantity: number;
  total: string;
  turnaround: string;
  readyDate: string;
  details: string[];
  files: string[];
}) {
  return (
    <section className="mx-auto max-w-2xl border border-ink/15 bg-paper-raised p-6 sm:p-10">
      <p className="text-sm font-medium tracking-[0.14em] text-accent uppercase">
        Order received
      </p>
      <h2 className="mt-3 font-display text-4xl tracking-tight text-ink sm:text-5xl">
        {orderCode}
      </h2>
      <p className="mt-4 text-base leading-7 text-muted">
        Save this tracking code. It is the number for {productName}. The job is
        marked received, and the artwork is in the shop folder.
      </p>
      <dl className="mt-8 grid gap-4 border-t border-line pt-6 text-sm">
        <Row term="Piece" value={`${productName} · ${quantity.toLocaleString("en-US")}`} />
        {details.length ? <Row term="Specifications" value={details.join(" · ")} /> : null}
        <Row term="Estimated total" value={formatMoney(total)} />
        <Row term="Turnaround" value={`${turnaround}, ready ${readyDate}`} />
        <Row term="Artwork" value={files.join(", ")} />
      </dl>
      <div className="mt-8 flex flex-wrap items-center gap-4">
        <Link
          href={`/track?code=${encodeURIComponent(orderCode)}`}
          className="inline-flex h-12 items-center justify-center rounded-full bg-ink px-6 text-sm font-medium text-paper hover:bg-press"
        >
          Track this order
        </Link>
        <Link href="/products" className="text-sm font-medium text-press">
          Back to products
        </Link>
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
