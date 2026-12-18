const links = [
  ["/account", "Current orders"],
  ["/account/orders", "Order history"],
  ["/account/profile", "Profile"],
  ["/account/addresses", "Addresses"],
  ["/account/saved", "Saved items"],
  ["/account/preferences", "Preferences"],
] as const;

export function AccountNav({ pathname }: { pathname: string }) {
  return (
    <nav aria-label="Account" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible lg:pb-0">
      {links.map(([href, label]) => {
        const active = href === "/account" ? pathname === "/account" : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <a
            key={href}
            href={href}
            aria-current={active ? "page" : undefined}
            className={
              active
                ? "shrink-0 rounded-full bg-ink px-3 py-2 text-sm text-paper"
                : "shrink-0 rounded-full px-3 py-2 text-sm text-ink hover:bg-ink/5"
            }
          >
            {label}
          </a>
        );
      })}
    </nav>
  );
}
