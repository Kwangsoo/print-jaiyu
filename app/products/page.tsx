import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogFilters } from "@/components/catalog-filters";
import { CatalogFallback, CatalogNotice } from "@/components/catalog-notice";
import { ProductCard } from "@/components/product-card";
import { productCategoryLabels, type ProductCategory } from "@/lib/database";
import { filterProducts, isProductCategory } from "@/lib/product-display";
import { getActiveProducts } from "@/lib/products";

export const metadata: Metadata = {
  title: "Products",
  description:
    "Active printing products at Jaiyu Printing Shop, with stock, size, finish, turnaround, and pricing.",
};

export default function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[]; q?: string | string[] }>;
}) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6 lg:py-16">
      <p className="text-sm font-medium tracking-[0.14em] text-accent uppercase">
        Products
      </p>
      <h1 className="mt-3 max-w-2xl font-display text-4xl tracking-tight text-ink sm:text-5xl">
        What is on the press
      </h1>
      <p className="mt-5 max-w-2xl text-lg leading-8 text-muted">
        Every card lists the paper stock, dimensions, lamination or finish,
        turnaround, and pricing tiers for that product.
      </p>
      <Suspense fallback={<div className="mt-10"><CatalogFallback /></div>}>
        <ProductCatalog searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ProductCatalog({
  searchParams,
}: {
  searchParams: Promise<{ category?: string | string[]; q?: string | string[] }>;
}) {
  const params = await searchParams;
  const categoryParam = firstParam(params.category);
  const category = categoryParam && isProductCategory(categoryParam)
    ? categoryParam
    : undefined;
  const query = firstParam(params.q)?.trim() || undefined;
  const result = await getActiveProducts();

  return (
    <>
      <CatalogFilters category={category} query={query} />
      <div className="mt-10">
        <CatalogResults result={result} category={category} query={query} />
      </div>
    </>
  );
}

function CatalogResults({
  result,
  category,
  query,
}: {
  result: Awaited<ReturnType<typeof getActiveProducts>>;
  category?: ProductCategory;
  query?: string;
}) {
  if (result.status === "unconfigured") {
    return (
      <CatalogNotice
        title="Catalog not connected"
        detail="Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env.local. Active products from the products table will show up here."
      />
    );
  }

  if (result.status === "error") {
    return (
      <CatalogNotice
        title="Catalog unavailable"
        detail="The products table could not be read. Check the Supabase URL, the publishable key, and that supabase/schema.sql has been applied."
      />
    );
  }

  const products = filterProducts(result.products, category, query);
  if (!products.length) {
    const scope = category ? productCategoryLabels[category] : "the catalog";
    return (
      <CatalogNotice
        title={query ? "No matches" : "No active products"}
        detail={
          query
            ? `Nothing in ${scope} matches “${query}”.`
            : category
              ? `No active ${productCategoryLabels[category].toLowerCase()} are in the catalog yet.`
              : "Add products with is_active turned on to fill this page."
        }
      />
    );
  }

  return (
    <ul className="grid gap-4 lg:grid-cols-2">
      {products.map((product) => (
        <li key={product.id}>
          <ProductCard product={product} />
        </li>
      ))}
    </ul>
  );
}

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}
