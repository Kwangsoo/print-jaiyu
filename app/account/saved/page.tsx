import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { toggleSavedAction } from "@/app/account/actions";
import { requireUser } from "@/lib/guard";
import { orderHref } from "@/lib/product-display";
import { getActiveProducts } from "@/lib/products";

export const metadata: Metadata = {
  title: "Saved items",
  description: "Products you saved to order later from Jaiyu Printing Shop.",
};

export default function SavedPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading saved items…</p>}>
      <SavedItems />
    </Suspense>
  );
}

async function SavedItems() {
  const user = await requireUser();
  const catalog = await getActiveProducts();
  const products = catalog.status === "ok" ? catalog.products : [];

  return (
    <section>
      <h2 className="font-display text-3xl tracking-tight text-ink">Saved items</h2>
      <p className="mt-2 text-sm text-muted">Products you marked on their pages. Ordering one starts a new job at today&apos;s price.</p>
      {catalog.status !== "ok" ? (
        <p className="mt-6 text-sm text-ink">The catalog could not be loaded.</p>
      ) : user.savedProductIds.length === 0 ? (
        <p className="mt-6 border border-dashed border-line bg-paper-raised p-5 text-sm text-muted">
          Nothing is saved yet. Open a product and choose Save for later.
        </p>
      ) : (
        <ul className="mt-6 grid gap-4">
          {user.savedProductIds.map((id) => {
            const product = products.find((item) => item.id === id);
            return (
              <li key={id} className="flex flex-wrap items-center justify-between gap-3 border border-line bg-paper-raised p-4">
                {product ? (
                  <div>
                    <Link href={`/products/${product.slug}`} className="font-medium text-ink hover:text-press">
                      {product.name}
                    </Link>
                    <p className="mt-1 text-sm text-muted">Available to order</p>
                  </div>
                ) : (
                  <div>
                    <p className="font-medium text-ink">This product is no longer offered</p>
                    <p className="mt-1 text-sm text-muted">It cannot be added to a new order.</p>
                  </div>
                )}
                <div className="flex flex-wrap gap-3">
                  {product ? (
                    <Link href={orderHref(product.slug)} className="text-sm font-medium text-press">
                      Order this
                    </Link>
                  ) : null}
                  <form action={toggleSavedAction}>
                    <input type="hidden" name="productId" value={id} />
                    <input type="hidden" name="next" value="/account/saved" />
                    <button type="submit" className="text-sm font-medium text-ink">
                      Remove
                    </button>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
