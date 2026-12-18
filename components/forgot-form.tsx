"use client";

import Link from "next/link";
import { useActionState } from "react";
import { sendReset } from "@/app/login/actions";
import { buttonClass, Field, fieldClass, FormMessage } from "@/components/text-field";

export function ForgotForm() {
  const [message, action, pending] = useActionState(sendReset, "");

  return (
    <form action={action} className="grid gap-4 border border-ink/15 bg-paper-raised p-5">
      <Field label="Email" htmlFor="email">
        <input id="email" name="email" type="email" required autoComplete="email" className={fieldClass} />
      </Field>
      <FormMessage message={message} />
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Sending…" : "Send reset link"}
      </button>
      <Link href="/login" className="text-sm font-medium text-press">
        Back to sign in
      </Link>
    </form>
  );
}
