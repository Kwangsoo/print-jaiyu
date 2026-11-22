import Link from "next/link";
import { productCategoryLabels, type Product } from "@/lib/database";
import { orderHref } from "@/lib/product-display";
import { ProductSpecs } from "@/components/product-specs";

export function ProductCard({ product }: { product: Product }) {
  return (
    <article className="flex h-full flex-col border border-line bg-paper-raised p-5">
      <p className="text-xs font-medium tracking-[0.14em] text-accent uppercase">
        {productCategoryLabels[product.category]}
      </p>
      <h2 className="mt-2 font-display text-2xl tracking-tight text-ink">
        <Link href={`/products/${product.slug}`} className="hover:text-press">
          {product.name}
        </Link>
      </h2>
      {product.description ? (
        <p className="mt-2 line-clamp-3 text-sm leading-6 text-muted">
          {product.description}
        </p>
      ) : null}
      <div className="mt-5">
        <ProductSpecs product={product} />
      </div>
      <div className="mt-6 flex flex-col gap-2 sm:flex-row">
        <Link
          href={orderHref(product.slug)}
          className="inline-flex h-11 items-center justify-center rounded-full bg-ink px-4 text-sm font-medium text-paper hover:bg-press"
        >
          Customize & Order This
        </Link>
        <Link
          href={`/products/${product.slug}`}
          className="inline-flex h-11 items-center justify-center rounded-full border border-ink/15 px-4 text-sm font-medium text-ink hover:border-ink/40"
        >
          Full specifications
        </Link>
      </div>
    </article>
  );
}
