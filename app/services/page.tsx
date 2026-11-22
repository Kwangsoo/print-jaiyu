import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { CatalogFallback, CatalogNotice } from "@/components/catalog-notice";
import { ProductCard } from "@/components/product-card";
import { productCategoryLabels, type ProductCategory } from "@/lib/database";
import { catalogHref, categorySummaries } from "@/lib/product-display";
import { getActiveProducts } from "@/lib/products";

export const metadata: Metadata = {
  title: "Services & Products",
  description:
    "Printing services at Jaiyu Printing Shop, with the active products in each category.",
};

const categories = Object.keys(productCategoryLabels) as ProductCategory[];

export default function ServicesPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6 lg:py-16">
      <p className="text-sm font-medium tracking-[0.14em] text-accent uppercase">
        Services & Products
      </p>
      <h1 className="mt-3 max-w-2xl font-display text-4xl tracking-tight text-ink sm:text-5xl">
        Services, then the pieces in each one
      </h1>
      <p className="mt-5 max-w-2xl text-lg leading-8 text-muted">
        Pick a service to see the active products, their print specifications,
        and the pricing tiers. Ordering starts from the product.
      </p>
      <Link
        href="/products"
        className="mt-8 inline-flex h-12 items-center justify-center rounded-full bg-ink px-6 text-sm font-medium text-paper hover:bg-press"
      >
        Browse all products
      </Link>
      <Suspense fallback={<div className="mt-12"><CatalogFallback /></div>}>
        <ServiceOverview />
      </Suspense>
    </div>
  );
}

async function ServiceOverview() {
  const result = await getActiveProducts();

  return (
    <div className="mt-12 grid gap-12">
      {result.status === "unconfigured" ? (
        <CatalogNotice
          title="Catalog not connected"
          detail="The service list below is the shop's lineup. Connect Supabase to show the active products under each one."
        />
      ) : null}
      {result.status === "error" ? (
        <CatalogNotice
          title="Catalog unavailable"
          detail="Services are listed below. The live products could not be loaded from Supabase."
        />
      ) : null}
      {categories.map((category) => {
        const products =
          result.status === "ok"
            ? result.products.filter((product) => product.category === category)
            : [];

        return (
          <section key={category} aria-labelledby={`service-${category}`}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h2
                  id={`service-${category}`}
                  className="font-display text-3xl tracking-tight text-ink"
                >
                  {productCategoryLabels[category]}
                </h2>
                <p className="mt-2 max-w-xl text-sm leading-6 text-muted">
                  {categorySummaries[category]}
                </p>
              </div>
              <Link
                href={catalogHref(category)}
                className="text-sm font-medium text-press"
              >
                See {productCategoryLabels[category].toLowerCase()}
              </Link>
            </div>
            {products.length ? (
              <ul className="mt-6 grid gap-4 lg:grid-cols-2">
                {products.map((product) => (
                  <li key={product.id}>
                    <ProductCard product={product} />
                  </li>
                ))}
              </ul>
            ) : result.status === "ok" ? (
              <p className="mt-4 text-sm text-muted">No active products in this service yet.</p>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}
