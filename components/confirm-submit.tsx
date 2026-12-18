"use client";

export function ConfirmSubmit({
  action,
  confirm,
  label,
  fields,
  className,
}: {
  action: (formData: FormData) => void | Promise<void>;
  confirm?: string;
  label: string;
  fields: Record<string, string>;
  className?: string;
}) {
  return (
    <form
      action={action}
      onSubmit={(event) => {
        if (confirm && !window.confirm(confirm)) {
          event.preventDefault();
        }
      }}
    >
      {Object.entries(fields).map(([name, value]) => (
        <input key={name} type="hidden" name={name} value={value} />
      ))}
      <button type="submit" className={className ?? "text-sm font-medium text-press"}>
        {label}
      </button>
    </form>
  );
}
