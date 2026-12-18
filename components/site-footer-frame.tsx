import { SiteFooter } from "@/components/site-footer";
import { readSession } from "@/lib/session";
import { getShopSettings } from "@/lib/shop-settings";

export async function SiteFooterFrame() {
  let showAdmin = false;
  try {
    const state = await readSession();
    showAdmin = state !== "anonymous" && state !== "stale" && state.role === "admin";
  } catch (error) {
    console.error(error);
  }

  const settings = await getShopSettings();
  return (
    <SiteFooter
      showAdmin={showAdmin}
      storeName={settings.general.storeName}
      tagline={settings.general.tagline}
    />
  );
}
