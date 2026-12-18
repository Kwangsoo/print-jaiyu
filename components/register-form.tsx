"use client";

import Link from "next/link";
import { useActionState } from "react";
import { register } from "@/app/login/actions";
import { buttonClass, Field, fieldClass, FormMessage } from "@/components/text-field";

export function RegisterForm({ next }: { next: string }) {
  const [message, action, pending] = useActionState(register, "");

  return (
    <form action={action} className="grid gap-4 border border-ink/15 bg-paper-raised p-5">
      <input type="hidden" name="next" value={next} />
      <Field label="Name" htmlFor="name">
        <input id="name" name="name" required autoComplete="name" className={fieldClass} />
      </Field>
      <Field label="Email" htmlFor="email">
        <input id="email" name="email" type="email" required autoComplete="email" className={fieldClass} />
      </Field>
      <Field label="Phone" htmlFor="phone">
        <input id="phone" name="phone" type="tel" autoComplete="tel" className={fieldClass} />
      </Field>
      <Field label="Password" htmlFor="password">
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          autoComplete="new-password"
          className={fieldClass}
        />
      </Field>
      <FormMessage message={message} />
      <button type="submit" disabled={pending} className={buttonClass}>
        {pending ? "Creating the account…" : "Create account"}
      </button>
      <p className="text-sm text-muted">
        Already registered?{" "}
        <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-medium text-press">
          Sign in
        </Link>
      </p>
    </form>
  );
}
