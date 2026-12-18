import type { Metadata } from "next";
import { ResetForm } from "@/components/reset-form";

export const metadata: Metadata = {
  title: "Choose a new password",
  description: "Set a new password for a Jaiyu Printing Shop account.",
};

export default function ResetPage() {
  return (
    <div className="mx-auto max-w-md px-5 py-14 sm:px-6">
      <p className="text-sm font-medium tracking-[0.14em] text-accent uppercase">Password</p>
      <h1 className="mt-3 font-display text-4xl tracking-tight text-ink">Choose a new password</h1>
      <div className="mt-8">
        <ResetForm />
      </div>
    </div>
  );
}
