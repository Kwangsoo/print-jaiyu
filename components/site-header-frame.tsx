import { SiteHeader } from "@/components/site-header";
import { readSession } from "@/lib/session";
import { safeAssetUrl } from "@/lib/shop-config";
import { getShopSettings } from "@/lib/shop-settings";

export async function SiteHeaderFrame() {
  let viewer: { role: "admin" | "customer"; name: string } | null = null;
  try {
    const state = await readSession();
    if (state === "stale") {
      viewer = { role: "customer", name: "Account" };
    } else if (state !== "anonymous") {
      viewer = { role: state.role, name: state.name };
    }
  } catch (error) {
    console.error(error);
  }

  const settings = await getShopSettings();
  return (
    <SiteHeader
      viewer={viewer}
      storeName={settings.general.storeName}
      logoUrl={safeAssetUrl(settings.branding.logoUrl)}
    />
  );
}
