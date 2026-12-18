import type { Metadata } from "next";
import { Suspense } from "react";
import { AdminNav } from "@/components/admin-nav";
import { ShopSettingsForm } from "@/components/shop-settings-form";
import { requireAdmin } from "@/lib/guard";
import { publicSettings } from "@/lib/shop-config";
import { readShopSettings } from "@/lib/shop-settings";

export const metadata: Metadata = {
  title: "Settings",
  description: "Shop staff settings for Jaiyu Printing Shop.",
};

export default function SettingsPage() {
  return (
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6 lg:py-16">
      <p className="text-sm font-medium tracking-[0.14em] text-accent uppercase">Admin</p>
      <h1 className="mt-3 font-display text-4xl tracking-tight text-ink sm:text-5xl">Shop settings</h1>
      <AdminNav current="settings" />
      <Suspense fallback={<p className="mt-8 text-sm text-muted">Checking the staff session…</p>}>
        <SettingsDesk />
      </Suspense>
    </div>
  );
}

async function SettingsDesk() {
  const staff = await requireAdmin();
  const record = await readShopSettings();

  return (
    <>
      <p className="mt-5 text-sm text-muted">Signed in as {staff.email}</p>
      <ShopSettingsForm
        initial={publicSettings(record.config)}
        notice={record.notice}
      />
    </>
  );
}
