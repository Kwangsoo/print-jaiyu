import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CatalogFallback, CatalogNotice } from "@/components/catalog-notice";
import { OrderForm } from "@/components/order-form";
import { getActiveProducts } from "@/lib/products";

export const metadata: Metadata = {
  title: "Place an Order",
  description:
    "Configure a print job, upload artwork, and receive a tracking code from Jaiyu Printing Shop.",
};

export default function OrderPage({
  searchParams,
}: {
  searchParams: Promise<{ product?: string | string[] }>;
}) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6 lg:py-16">
      <p className="text-sm font-medium tracking-[0.14em] text-accent uppercase">
        Place an Order
      </p>
      <h1 className="mt-3 max-w-2xl font-display text-4xl tracking-tight text-ink sm:text-5xl">
        Configure the job and send the file
      </h1>
      <p className="mt-5 max-w-2xl text-lg leading-8 text-muted">
        Choose the piece, stock, size, finish, and quantity. The estimate and
        ready date update as you go. Print-ready files upload with the order.
      </p>
      <Suspense fallback={<div className="mt-10"><CatalogFallback /></div>}>
        <OrderCatalog searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function OrderCatalog({
  searchParams,
}: {
  searchParams: Promise<{ product?: string | string[] }>;
}) {
  const params = await searchParams;
  const slug = Array.isArray(params.product) ? params.product[0] : params.product;
  const result = await getActiveProducts();

  if (result.status === "unconfigured") {
    return (
      <div className="mt-10">
        <CatalogNotice
          title="Catalog not connected"
          detail="Connect Supabase to load products into this form. A product link will pre-select that item once the catalog is available."
        />
      </div>
    );
  }

  if (result.status === "error") {
    return (
      <div className="mt-10">
        <CatalogNotice
          title="Catalog unavailable"
          detail="Products could not be loaded, so an order cannot be started."
        />
      </div>
    );
  }

  if (!result.products.length) {
    return (
      <div className="mt-10">
        <CatalogNotice
          title="No products to order"
          detail="Add an active product before starting an order."
        />
        <Link href="/products" className="mt-4 inline-flex text-sm font-medium text-press">
          Back to products
        </Link>
      </div>
    );
  }

  return (
    <div className="mt-10">
      <OrderForm products={result.products} initialSlug={slug} />
    </div>
  );
}
