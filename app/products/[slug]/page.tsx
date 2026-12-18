import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CatalogFallback, CatalogNotice } from "@/components/catalog-notice";
import { ProductSpecs } from "@/components/product-specs";
import { toggleSavedAction } from "@/app/account/actions";
import { productCategoryLabels, type Product } from "@/lib/database";
import { catalogHref, formatMoney, orderHref, safeImageUrl } from "@/lib/product-display";
import { getProductBySlug } from "@/lib/products";
import { readSession } from "@/lib/session";

type ProductPageProps = {
  params: Promise<{ slug: string }>;
};

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const result = await getProductBySlug(slug);
  if (result.status !== "ok") {
    return { title: "Product" };
  }

  return {
    title: result.product.name,
    description: result.product.description || `${result.product.name} at Jaiyu Printing Shop.`,
  };
}

export default function ProductPage({ params }: ProductPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6">
          <CatalogFallback />
        </div>
      }
    >
      <ProductDetail params={params} />
    </Suspense>
  );
}

async function ProductDetail({ params }: ProductPageProps) {
  const { slug } = await params;
  const result = await getProductBySlug(slug);

  if (result.status === "missing") {
    notFound();
  }

  return (
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6 lg:py-16">
      <p className="text-sm text-muted">
        <Link href="/services" className="hover:text-ink">
          Services
        </Link>
        <span aria-hidden="true"> / </span>
        <Link href="/products" className="hover:text-ink">
          Products
        </Link>
      </p>

      {result.status === "unconfigured" ? (
        <div className="mt-8">
          <CatalogNotice
            title="Catalog not connected"
            detail="Add the Supabase URL and publishable key to .env.local to open a product."
          />
        </div>
      ) : null}

      {result.status === "error" ? (
        <div className="mt-8">
          <CatalogNotice
            title="Catalog unavailable"
            detail="This product could not be loaded from Supabase."
          />
        </div>
      ) : null}

      {result.status === "ok" ? (
        <ProductSheet product={result.product} saved={await savedProduct(result.product.id)} signedIn={await signedIn()} />
      ) : null}
    </div>
  );
}

function ProductSheet({
  product,
  saved,
  signedIn: hasSession,
}: {
  product: Product;
  saved: boolean;
  signedIn: boolean;
}) {
  const image = safeImageUrl(product.image_url);

  return (
    <article className="mt-6 grid items-start gap-10 lg:grid-cols-[0.9fr_1.1fr]">
      <div>
        {image ? (
          // Product art is stored as a full URL on the row, so it is not limited to one image host.
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={image}
            alt=""
            className="aspect-[4/3] w-full border border-line object-cover"
          />
        ) : (
          <div className="grid aspect-[4/3] place-items-center border border-line bg-paper-raised">
            <p className="font-display text-3xl text-ink">{formatMoney(product.base_price)}</p>
          </div>
        )}
      </div>
      <div>
        <p className="text-sm font-medium tracking-[0.14em] text-accent uppercase">
          {productCategoryLabels[product.category]}
        </p>
        <h1 className="mt-3 font-display text-4xl tracking-tight text-ink sm:text-5xl">
          {product.name}
        </h1>
        {product.description ? (
          <p className="mt-5 max-w-xl text-lg leading-8 text-muted">{product.description}</p>
        ) : null}
        <div className="mt-8 border border-line bg-paper-raised p-5 sm:p-6">
          <ProductSpecs product={product} variant="full" />
        </div>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <Link
            href={orderHref(product.slug)}
            className="inline-flex h-12 items-center justify-center rounded-full bg-ink px-6 text-sm font-medium text-paper hover:bg-press"
          >
            Customize & Order This
          </Link>
          <Link
            href={catalogHref(product.category)}
            className="inline-flex h-12 items-center justify-center rounded-full border border-ink/15 px-6 text-sm font-medium text-ink hover:border-ink/40"
          >
            More {productCategoryLabels[product.category].toLowerCase()}
          </Link>
          {hasSession ? (
            <form action={toggleSavedAction}>
              <input type="hidden" name="productId" value={product.id} />
              <input type="hidden" name="next" value={`/products/${product.slug}`} />
              <button
                type="submit"
                className="inline-flex h-12 items-center justify-center rounded-full border border-ink/15 px-6 text-sm font-medium text-ink hover:border-ink/40"
              >
                {saved ? "Remove from saved items" : "Save for later"}
              </button>
            </form>
          ) : (
            <Link
              href={`/login?next=${encodeURIComponent(`/products/${product.slug}`)}`}
              className="inline-flex h-12 items-center justify-center rounded-full border border-ink/15 px-6 text-sm font-medium text-ink hover:border-ink/40"
            >
              Sign in to save
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}

async function signedIn() {
  try {
    const state = await readSession();
    return typeof state === "object";
  } catch (error) {
    console.error(error);
    return false;
  }
}

async function savedProduct(productId: string) {
  try {
    const state = await readSession();
    return typeof state === "object" && state.savedProductIds.includes(productId);
  } catch {
    return false;
  }
}
