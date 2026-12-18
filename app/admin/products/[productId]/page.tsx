import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AdminNav } from "@/components/admin-nav";
import { ProductSpecEditor } from "@/components/product-spec-editor";
import { getAdminProduct, productToDraft } from "@/lib/admin-products";
import { requireAdmin } from "@/lib/guard";

type PageProps = { params: Promise<{ productId: string }> };

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { productId } = await params;
  const result = await getAdminProduct(productId);
  return { title: result.ok ? result.product.name : "Product" };
}

export default function AdminProductPage({ params }: PageProps) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6 lg:py-16">
      <p className="text-sm font-medium tracking-[0.14em] text-accent uppercase">Admin</p>
      <h1 className="mt-3 font-display text-4xl tracking-tight text-ink">Configure specs</h1>
      <AdminNav current="products" />
      <Suspense fallback={<p className="mt-8 text-sm text-muted">Loading this product…</p>}>
        <ProductEditor params={params} />
      </Suspense>
    </div>
  );
}

async function ProductEditor({ params }: PageProps) {
  await requireAdmin();
  const { productId } = await params;
  const result = await getAdminProduct(productId);
  if (!result.ok && result.status === 404) {
    notFound();
  }
  if (!result.ok) {
    return (
      <p role="alert" className="mt-8 border border-accent/40 bg-paper-raised px-4 py-3 text-sm text-ink">
        {result.message}
      </p>
    );
  }

  return (
    <>
      {!result.product.configured ? (
        <p className="mt-4 max-w-3xl text-sm leading-6 text-muted">
          This product was created before offset specs were stored. The sizes, paper, and prices below are filled from the current catalog. Save to keep them.
        </p>
      ) : null}
      <ProductSpecEditor productId={result.product.id} initial={productToDraft(result.product)} />
    </>
  );
}
