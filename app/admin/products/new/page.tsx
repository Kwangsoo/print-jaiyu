import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { AdminNav } from "@/components/admin-nav";
import { NewProductForm } from "@/components/new-product-form";
import { requireAdmin } from "@/lib/guard";

export const metadata: Metadata = {
  title: "Add product",
  description: "Add a printing product and its starting offset specifications.",
};

export default function NewProductPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6 lg:py-16">
      <p className="text-sm font-medium tracking-[0.14em] text-accent uppercase">Admin</p>
      <h1 className="mt-3 font-display text-4xl tracking-tight text-ink">Add a product</h1>
      <AdminNav current="products" />
      <p className="mt-6 max-w-2xl text-sm leading-6 text-muted">
        <Link href="/admin/products" className="font-medium text-press">
          Back to products
        </Link>
      </p>
      <Suspense fallback={<p className="mt-8 text-sm text-muted">Checking the staff session…</p>}>
        <NewProductGate />
      </Suspense>
    </div>
  );
}

async function NewProductGate() {
  await requireAdmin();
  return <NewProductForm />;
}
