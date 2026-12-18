import type { Metadata } from "next";
import { ForgotForm } from "@/components/forgot-form";

export const metadata: Metadata = {
  title: "Forgot password",
  description: "Reset the password for a Jaiyu Printing Shop account.",
};

export default function ForgotPage() {
  return (
    <div className="mx-auto max-w-md px-5 py-14 sm:px-6">
      <p className="text-sm font-medium tracking-[0.14em] text-accent uppercase">Password</p>
      <h1 className="mt-3 font-display text-4xl tracking-tight text-ink">Reset a password</h1>
      <p className="mt-4 leading-7 text-muted">
        We send a link when the email matches an account. The page does not say whether that address is registered.
      </p>
      <div className="mt-8">
        <ForgotForm />
      </div>
    </div>
  );
}
