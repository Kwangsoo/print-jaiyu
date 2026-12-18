import type { Metadata } from "next";
import { Suspense } from "react";
import { PreferencesForm } from "@/components/preferences-form";
import { requireUser } from "@/lib/guard";

export const metadata: Metadata = {
  title: "Preferences",
  description: "Notification preferences and account sign-out for Jaiyu Printing Shop.",
};

export default function PreferencesPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading preferences…</p>}>
      <PreferenceScreen />
    </Suspense>
  );
}

async function PreferenceScreen() {
  const user = await requireUser();
  return <PreferencesForm preferences={user.preferences} canClose={user.role !== "admin"} />;
}
