import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CatalogFallback, CatalogNotice } from "@/components/catalog-notice";
import { OrderForm } from "@/components/order-form";
import { readSession } from "@/lib/session";
import { getActiveProducts } from "@/lib/products";
import { getShopSettings } from "@/lib/shop-settings";

export const metadata: Metadata = {
  title: "Place an Order",
  description:
    "Configure a print job, upload artwork, and receive a tracking code from Jaiyu Printing Shop.",
};

export default function OrderPage({
  searchParams,
}: {
  searchParams: Promise<{
    product?: string | string[];
    size?: string | string[];
    paper?: string | string[];
    finish?: string | string[];
    quantity?: string | string[];
  }>;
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
  searchParams: Promise<{
    product?: string | string[];
    size?: string | string[];
    paper?: string | string[];
    finish?: string | string[];
    quantity?: string | string[];
  }>;
}) {
  const params = await searchParams;
  const slug = first(params.product);
  const quantity = Number.parseInt(first(params.quantity), 10);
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

  let contact: { name: string; email: string; phone: string } | undefined;
  let signedIn = false;
  try {
    const session = await readSession();
    if (typeof session === "object") {
      signedIn = true;
      contact = { name: session.name, email: session.email, phone: session.phone };
    }
  } catch (error) {
    console.error(error);
  }

  const settings = await getShopSettings();
  const pickup =
    settings.checkout.localPickupEnabled && settings.checkout.pickupInstructions
      ? settings.checkout.pickupInstructions
      : "";

  return (
    <div className="mt-10">
      {pickup ? <p className="mb-6 max-w-2xl text-sm leading-6 text-muted">{pickup}</p> : null}
      <OrderForm
        products={result.products}
        initialSlug={slug}
        initialSelection={{
          sizeId: first(params.size),
          paperStockId: first(params.paper),
          finishId: first(params.finish),
          quantity: Number.isInteger(quantity) ? quantity : undefined,
        }}
        contact={contact}
        rules={{
          timeZone: settings.general.timezone,
          signedIn,
          checkout: settings.checkout,
          uploads: settings.uploads,
        }}
      />
    </div>
  );
}

function first(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}
