import Link from "next/link";

export function AdminNav({ current }: { current: "orders" | "products" | "settings" }) {
  const items = [
    { href: "/admin", id: "orders" as const, label: "Orders" },
    { href: "/admin/products", id: "products" as const, label: "Products" },
    { href: "/admin/settings", id: "settings" as const, label: "Settings" },
  ];

  return (
    <nav aria-label="Admin" className="mt-6 flex flex-wrap gap-2">
      {items.map((item) => (
        <Link
          key={item.id}
          href={item.href}
          aria-current={item.id === current ? "page" : undefined}
          className={
            item.id === current
              ? "rounded-full bg-ink px-3 py-1.5 text-sm text-paper"
              : "rounded-full border border-line px-3 py-1.5 text-sm text-ink hover:border-ink"
          }
        >
          {item.label}
        </Link>
      ))}
    </nav>
  );
}
