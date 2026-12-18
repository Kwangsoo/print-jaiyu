import Script from "next/script";
import type { ReactNode } from "react";
import { currentPath } from "@/lib/guard";
import { readSession } from "@/lib/session";
import { getShopSettings } from "@/lib/shop-settings";

export async function ShopGate({ children }: { children: ReactNode }) {
  const settings = await getShopSettings();
  const path = await currentPath();
  let admin = false;
  try {
    const session = await readSession();
    admin = session !== "anonymous" && session !== "stale" && session.role === "admin";
  } catch (error) {
    console.error(error);
  }

  const open =
    path.startsWith("/login") ||
    path.startsWith("/forgot") ||
    path.startsWith("/reset") ||
    path.startsWith("/admin");

  if (settings.integrations.maintenanceMode && !admin && !open) {
    return (
      <section className="mx-auto max-w-2xl px-5 py-20">
        <p className="text-sm font-medium tracking-[0.14em] text-accent uppercase">Maintenance</p>
        <h1 className="mt-3 font-display text-4xl tracking-tight text-ink">{settings.general.storeName}</h1>
        <p className="mt-4 text-base leading-7 text-muted">{settings.integrations.maintenanceMessage}</p>
      </section>
    );
  }

  const analyticsId = settings.integrations.analyticsEnabled ? settings.integrations.analyticsId : "";

  return (
    <>
      {settings.branding.announcementEnabled && settings.branding.announcement ? (
        <p className="bg-ink px-5 py-2 text-center text-sm text-paper">{settings.branding.announcement}</p>
      ) : null}
      {children}
      <Analytics id={analyticsId} />
    </>
  );
}

function Analytics({ id }: { id: string }) {
  if (/^G-[A-Z0-9]+$/.test(id)) {
    return (
      <>
        <Script src={`https://www.googletagmanager.com/gtag/js?id=${id}`} strategy="afterInteractive" />
        <Script id="shop-ga4" strategy="afterInteractive">
          {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${id}');`}
        </Script>
      </>
    );
  }

  if (/^GTM-[A-Z0-9]+$/.test(id)) {
    return (
      <Script id="shop-gtm" strategy="afterInteractive">
        {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${id}');`}
      </Script>
    );
  }

  if (/^\d{5,20}$/.test(id)) {
    return (
      <Script id="shop-meta" strategy="afterInteractive">
        {`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${id}');fbq('track','PageView');`}
      </Script>
    );
  }

  return null;
}
