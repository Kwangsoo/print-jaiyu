import type { Metadata } from "next";
import { Fraunces, Geist } from "next/font/google";
import { Suspense } from "react";
import { SiteFooter } from "@/components/site-footer";
import { SiteFooterFrame } from "@/components/site-footer-frame";
import { ShopGate } from "@/components/shop-gate";
import { SiteHeaderFrame } from "@/components/site-header-frame";
import { safeAssetUrl } from "@/lib/shop-config";
import { getShopSettings } from "@/lib/shop-settings";
import { shop } from "@/lib/site";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const fraunces = Fraunces({
  variable: "--font-fraunces",
  subsets: ["latin"],
});

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getShopSettings();
  const name = settings.general.storeName || shop.name;
  const favicon = safeAssetUrl(settings.branding.faviconUrl);
  const image = safeAssetUrl(settings.branding.ogImageUrl);
  return {
    title: {
      default: settings.branding.defaultMetaTitle || name,
      template: `%s · ${name}`,
    },
    description: settings.branding.defaultMetaDescription || shop.description,
    robots: settings.branding.indexingEnabled
      ? { index: true, follow: true }
      : { index: false, follow: false },
    ...(favicon ? { icons: { icon: favicon } } : {}),
    ...(image ? { openGraph: { images: [image] } } : {}),
  };
}

function HeaderFallback() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/95">
      <div className="h-1 bg-accent" aria-hidden="true" />
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-5 py-3 sm:px-6">
        <span className="grid size-9 place-items-center border border-ink text-sm font-semibold">
          J
        </span>
        <span className="font-display text-lg tracking-tight text-ink">{shop.name}</span>
      </div>
    </header>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${fraunces.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col">
        <a
          href="#main"
          className="sr-only focus:not-sr-only focus:absolute focus:top-3 focus:left-3 focus:z-50 focus:rounded-md focus:bg-paper focus:px-3 focus:py-2"
        >
          Skip to content
        </a>
        <Suspense fallback={<HeaderFallback />}>
          <SiteHeaderFrame />
        </Suspense>
        <main id="main" className="flex-1">
          <Suspense fallback={children}>
            <ShopGate>{children}</ShopGate>
          </Suspense>
        </main>
        <Suspense fallback={<SiteFooter />}>
          <SiteFooterFrame />
        </Suspense>
      </body>
    </html>
  );
}
