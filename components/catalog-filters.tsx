import Link from "next/link";
import { productCategoryLabels, type ProductCategory } from "@/lib/database";
import { catalogHref } from "@/lib/product-display";

const categories = Object.keys(productCategoryLabels) as ProductCategory[];

export function CatalogFilters({
  category,
  query,
}: {
  category?: ProductCategory;
  query?: string;
}) {
  return (
    <div className="mt-8">
      <nav aria-label="Product categories">
        <ul className="flex flex-wrap gap-2">
          <li>
            <CategoryLink href={catalogHref(undefined, query)} current={!category}>
              All
            </CategoryLink>
          </li>
          {categories.map((item) => (
            <li key={item}>
              <CategoryLink
                href={catalogHref(item, query)}
                current={category === item}
              >
                {productCategoryLabels[item]}
              </CategoryLink>
            </li>
          ))}
        </ul>
      </nav>
      <form action="/products" className="mt-4 flex flex-col gap-2 sm:flex-row">
        {category ? <input type="hidden" name="category" value={category} /> : null}
        <label className="sr-only" htmlFor="catalog-search">
          Search products
        </label>
        <input
          id="catalog-search"
          name="q"
          defaultValue={query ?? ""}
          placeholder="Search name, stock, size, or finish"
          className="h-11 flex-1 border border-line bg-paper-raised px-3 text-sm text-ink outline-none placeholder:text-muted"
        />
        <button
          type="submit"
          className="inline-flex h-11 items-center justify-center rounded-full bg-ink px-5 text-sm font-medium text-paper hover:bg-press"
        >
          Search
        </button>
        {query ? (
          <Link
            href={catalogHref(category)}
            className="inline-flex h-11 items-center justify-center px-3 text-sm text-press"
          >
            Clear search
          </Link>
        ) : null}
      </form>
    </div>
  );
}

function CategoryLink({
  href,
  current,
  children,
}: {
  href: string;
  current: boolean;
  children: string;
}) {
  return (
    <Link
      href={href}
      aria-current={current ? "page" : undefined}
      className={
        current
          ? "inline-flex h-9 items-center rounded-full bg-ink px-3 text-sm text-paper"
          : "inline-flex h-9 items-center rounded-full border border-line bg-paper-raised px-3 text-sm text-ink hover:border-ink/30"
      }
    >
      {children}
    </Link>
  );
}
