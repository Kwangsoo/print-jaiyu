import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { deleteProductAction, duplicateProductAction, setProductStatusAction } from "@/app/admin/products/actions";
import { AdminNav } from "@/components/admin-nav";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { buttonClass, fieldClass } from "@/components/text-field";
import { filterAdminProducts, listAdminProducts, productBadges, type AdminProduct } from "@/lib/admin-products";
import { productCategoryLabels, type ProductCategory } from "@/lib/database";
import { requireAdmin } from "@/lib/guard";
import { isProductCategory, safeImageUrl } from "@/lib/product-display";

export const metadata: Metadata = {
  title: "Products",
  description: "Add and configure printing products for Jaiyu Printing Shop.",
};

type Search = {
  q?: string | string[];
  category?: string | string[];
  status?: string | string[];
  color?: string | string[];
  notice?: string | string[];
};

export default function AdminProductsPage({ searchParams }: { searchParams: Promise<Search> }) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6 lg:py-16">
      <p className="text-sm font-medium tracking-[0.14em] text-accent uppercase">Admin</p>
      <h1 className="mt-3 font-display text-4xl tracking-tight text-ink sm:text-5xl">Products</h1>
      <AdminNav current="products" />
      <Suspense fallback={<p className="mt-8 text-sm text-muted">Loading the catalog…</p>}>
        <ProductDesk searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function ProductDesk({ searchParams }: { searchParams: Promise<Search> }) {
  await requireAdmin();
  const params = await searchParams;
  const filters = {
    q: first(params.q),
    category: categoryParam(first(params.category)),
    status: statusParam(first(params.status)),
    color: colorParam(first(params.color)),
  };
  const notice = first(params.notice);
  const listed = await listAdminProducts();
  const href = listHref(filters);

  return (
    <>
      <div className="mt-6">
        <Link href="/admin/products/new" className={buttonClass}>
          + Add New Product
        </Link>
      </div>
      {notice ? (
        <p role="alert" className="mt-6 border border-accent/40 bg-paper-raised px-4 py-3 text-sm text-ink">
          {notice}
        </p>
      ) : null}
      <form action="/admin/products" className="mt-6 grid gap-3 md:grid-cols-[1.4fr_repeat(3,minmax(0,1fr))_auto] md:items-end">
        <label className="grid gap-1 text-sm text-ink">
          Search
          <input name="q" defaultValue={filters.q} placeholder="Name, SKU, or slug" className={fieldClass} />
        </label>
        <label className="grid gap-1 text-sm text-ink">
          Category
          <select name="category" defaultValue={filters.category} className={fieldClass}>
            <option value="">All</option>
            {(Object.keys(productCategoryLabels) as ProductCategory[]).map((category) => (
              <option key={category} value={category}>
                {productCategoryLabels[category]}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm text-ink">
          Status
          <select name="status" defaultValue={filters.status} className={fieldClass}>
            <option value="">All</option>
            <option value="active">Active</option>
            <option value="hidden">Hidden</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm text-ink">
          Color
          <select name="color" defaultValue={filters.color} className={fieldClass}>
            <option value="">All</option>
            <option value="1">1-Color</option>
            <option value="2">2-Color</option>
            <option value="4">Full Color</option>
          </select>
        </label>
        <button type="submit" className={buttonClass}>
          Filter
        </button>
      </form>
      {listed.ok ? (
        <ProductTable products={filterAdminProducts(listed.products, filters)} next={href} />
      ) : (
        <p role="alert" className="mt-8 border border-accent/40 bg-paper-raised px-4 py-3 text-sm text-ink">
          {listed.message}
        </p>
      )}
    </>
  );
}

function ProductTable({ products, next }: { products: AdminProduct[]; next: string }) {
  if (!products.length) {
    return <p className="mt-8 text-sm text-muted">No products match this view.</p>;
  }

  return (
    <div className="mt-6 overflow-x-auto">
      <table className="w-full min-w-[64rem] border-collapse text-left text-sm">
        <thead>
          <tr className="border-b border-line text-xs tracking-wide text-muted uppercase">
            <th className="py-2 pr-3 font-medium">Product</th>
            <th className="py-2 pr-3 font-medium">Category</th>
            <th className="py-2 pr-3 font-medium">Color</th>
            <th className="py-2 pr-3 font-medium">Paper</th>
            <th className="py-2 pr-3 font-medium">Finishing</th>
            <th className="py-2 pr-3 font-medium">Quantities</th>
            <th className="py-2 pr-3 font-medium">Status</th>
            <th className="py-2 font-medium">Actions</th>
          </tr>
        </thead>
        <tbody>
          {products.map((product) => {
            const image = safeImageUrl(product.imageUrl);
            return (
              <tr key={product.id} className="border-b border-line align-top">
                <td className="py-3 pr-3">
                  <span className="flex items-center gap-3">
                    {image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={image} alt="" className="size-10 border border-line object-cover" />
                    ) : (
                      <span className="grid size-10 place-items-center border border-line text-xs text-muted">
                        {product.name.slice(0, 1)}
                      </span>
                    )}
                    <span>
                      <span className="block font-medium text-ink">{product.name}</span>
                      <span className="block text-xs text-muted">{product.sku || "No SKU"} · {product.slug}</span>
                    </span>
                  </span>
                </td>
                <td className="py-3 pr-3 text-ink">{productCategoryLabels[product.category]}</td>
                <td className="py-3 pr-3">
                  <span className="flex flex-wrap gap-1">
                    {productBadges(product).map((badge) => (
                      <span key={badge} className="border border-line px-1.5 py-0.5 text-xs text-ink">
                        {badge}
                      </span>
                    ))}
                  </span>
                </td>
                <td className="py-3 pr-3 text-ink">{product.paperCount}</td>
                <td className="py-3 pr-3 text-ink">{product.finishingCount}</td>
                <td className="py-3 pr-3 text-ink">{product.quantityLabel}</td>
                <td className="py-3 pr-3">
                  <ConfirmSubmit
                    action={setProductStatusAction}
                    label={product.isActive ? "Active" : "Hidden"}
                    fields={{ id: product.id, isActive: product.isActive ? "false" : "true", next }}
                  />
                </td>
                <td className="py-3">
                  <span className="flex flex-wrap gap-3">
                    <Link href={`/admin/products/${product.id}`} className="font-medium text-press">
                      Configure Specs
                    </Link>
                    <ConfirmSubmit
                      action={duplicateProductAction}
                      label="Duplicate"
                      fields={{ id: product.id, next }}
                    />
                    <ConfirmSubmit
                      action={deleteProductAction}
                      confirm={`Delete ${product.name}? This cannot be undone.`}
                      label="Delete"
                      fields={{ id: product.id, next }}
                      className="text-sm font-medium text-accent"
                    />
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function listHref(filters: { q: string; category: string; status: string; color: string }) {
  const params = new URLSearchParams();
  if (filters.q) {
    params.set("q", filters.q);
  }
  if (filters.category) {
    params.set("category", filters.category);
  }
  if (filters.status) {
    params.set("status", filters.status);
  }
  if (filters.color) {
    params.set("color", filters.color);
  }
  const search = params.toString();
  return search ? `/admin/products?${search}` : "/admin/products";
}

function first(value: string | string[] | undefined) {
  const raw = Array.isArray(value) ? value[0] : value;
  return raw?.trim() ?? "";
}

function categoryParam(value: string) {
  return isProductCategory(value) ? value : "";
}

function statusParam(value: string) {
  return value === "active" || value === "hidden" ? value : "";
}

function colorParam(value: string) {
  return value === "1" || value === "2" || value === "4" ? value : "";
}
