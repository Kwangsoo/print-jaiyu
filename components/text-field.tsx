import type { ReactNode } from "react";

export const fieldClass =
  "h-11 w-full border border-line bg-paper px-3 text-sm text-ink outline-none";

export const buttonClass =
  "inline-flex h-11 items-center justify-center rounded-full bg-ink px-5 text-sm font-medium text-paper hover:bg-press disabled:opacity-50";

export const secondaryButtonClass =
  "inline-flex h-11 items-center justify-center rounded-full border border-ink/15 px-5 text-sm font-medium text-ink hover:border-ink/40";

export function Field({
  label,
  htmlFor,
  children,
}: {
  label: string;
  htmlFor: string;
  children: ReactNode;
}) {
  return (
    <div>
      <label htmlFor={htmlFor} className="text-sm font-medium text-ink">
        {label}
      </label>
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

export function FormMessage({ message }: { message: string }) {
  if (!message) {
    return null;
  }

  return (
    <p role="alert" className="text-sm text-ink">
      {message}
    </p>
  );
}
