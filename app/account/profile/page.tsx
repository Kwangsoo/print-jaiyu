import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileForms } from "@/components/profile-forms";
import { requireUser } from "@/lib/guard";

export const metadata: Metadata = {
  title: "Profile",
  description: "Update the name, phone, email, and password on your Jaiyu account.",
};

export default function ProfilePage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading profile…</p>}>
      <ProfileScreen />
    </Suspense>
  );
}

async function ProfileScreen() {
  const user = await requireUser();
  return <ProfileForms user={user} />;
}
