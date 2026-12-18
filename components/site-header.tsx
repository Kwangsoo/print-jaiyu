"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { signOut } from "@/app/login/actions";
import { adminNav, customerNav, shop } from "@/lib/site";

export type HeaderViewer = {
  role: "admin" | "customer";
  name: string;
} | null;

function isCurrent(pathname: string, href: string) {
  if (href === "/services") {
    return pathname === "/services" || pathname.startsWith("/products");
  }
  if (href === "/account") {
    return pathname === "/account" || pathname.startsWith("/account/");
  }

  return pathname === href;
}

function linkClass(active: boolean, emphasis: boolean) {
  if (emphasis) {
    return active
      ? "rounded-full bg-ink px-3.5 py-2 text-sm font-medium text-paper"
      : "rounded-full bg-ink px-3.5 py-2 text-sm font-medium text-paper hover:bg-press";
  }

  return active
    ? "rounded-full px-3 py-2 text-sm font-medium text-ink"
    : "rounded-full px-3 py-2 text-sm text-ink/80 hover:bg-ink/5 hover:text-ink";
}

export function SiteHeader({
  viewer,
  storeName = shop.name,
  logoUrl = "",
}: {
  viewer: HeaderViewer;
  storeName?: string;
  logoUrl?: string;
}) {
  const pathname = usePathname();
  const [openPath, setOpenPath] = useState<string | null>(null);
  const open = openPath === pathname;

  function closeMenu() {
    setOpenPath(null);
  }

  function toggleMenu() {
    setOpenPath((current) => (current === pathname ? null : pathname));
  }

  useEffect(() => {
    if (!open) {
      return;
    }

    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setOpenPath(null);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/95 backdrop-blur-sm print:hidden">
      <div className="h-1 bg-accent" aria-hidden="true" />
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-3 sm:px-6">
        <Link href="/" className="flex min-w-0 items-center gap-3 rounded-md">
          {logoUrl ? (
            // Admin-supplied logos are arbitrary https URLs, outside the image allowlist.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt="" className="size-9 shrink-0 object-contain" />
          ) : (
            <span
              aria-hidden="true"
              className="grid size-9 shrink-0 place-items-center border border-ink text-sm font-semibold tracking-tight"
            >
              {storeName.slice(0, 1).toUpperCase()}
            </span>
          )}
          <span className="min-w-0">
            <span className="block truncate font-display text-lg leading-none tracking-tight text-ink">
              {storeName}
            </span>
            <span className="mt-1 block text-xs tracking-wide text-muted">
              {shop.domain}
            </span>
          </span>
        </Link>

        <nav aria-label="Primary" className="hidden items-center gap-1 lg:flex">
          {customerNav.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              aria-current={pathname === item.href ? "page" : undefined}
              className={linkClass(isCurrent(pathname, item.href), item.href === "/order")}
            >
              {item.label}
            </Link>
          ))}
          <span aria-hidden="true" className="mx-2 h-5 w-px bg-line" />
          {viewer?.role === "admin" ? <AdminLink pathname={pathname} /> : null}
          <AccountLink viewer={viewer} pathname={pathname} />
          {viewer ? <LogOutButton /> : null}
        </nav>

        <button
          type="button"
          className="inline-flex items-center gap-2 rounded-full border border-line px-3 py-2 text-sm text-ink lg:hidden"
          aria-expanded={open}
          aria-controls="site-menu"
          onClick={toggleMenu}
        >
          {open ? "Close" : "Menu"}
        </button>
      </div>

      {open ? (
        <nav
          id="site-menu"
          aria-label="Primary"
          className="border-t border-line px-5 py-3 lg:hidden"
        >
          <ul className="flex flex-col gap-1">
            {customerNav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={pathname === item.href ? "page" : undefined}
                  onClick={() => {
                    if (item.href === pathname) {
                      closeMenu();
                    }
                  }}
                  className={`block ${linkClass(isCurrent(pathname, item.href), item.href === "/order")}`}
                >
                  {item.label}
                </Link>
              </li>
            ))}
            {viewer?.role === "admin" ? (
              <li>
                <AdminLink
                  pathname={pathname}
                  onClick={() => {
                    if (adminNav.href === pathname) {
                      closeMenu();
                    }
                  }}
                />
              </li>
            ) : null}
            <li>
              <AccountLink
                viewer={viewer}
                pathname={pathname}
                onClick={() => {
                  const href = viewer ? "/account" : "/login";
                  if (href === pathname) {
                    closeMenu();
                  }
                }}
              />
            </li>
            {viewer ? (
              <li>
                <LogOutButton block />
              </li>
            ) : null}
          </ul>
        </nav>
      ) : null}
    </header>
  );
}

function AdminLink({ pathname, onClick }: { pathname: string; onClick?: () => void }) {
  return (
    <Link
      href={adminNav.href}
      aria-current={pathname === adminNav.href ? "page" : undefined}
      onClick={onClick}
      className={`block ${linkClass(pathname === adminNav.href, false)}`}
    >
      {adminNav.label}
    </Link>
  );
}

function LogOutButton({ block = false }: { block?: boolean }) {
  return (
    <form action={signOut} className={block ? "block" : "inline-flex"}>
      <button
        type="submit"
        className={`${block ? "block w-full text-left" : ""} ${linkClass(false, false)}`}
      >
        Log out
      </button>
    </form>
  );
}

function AccountLink({
  viewer,
  pathname,
  onClick,
}: {
  viewer: HeaderViewer;
  pathname: string;
  onClick?: () => void;
}) {
  const href = viewer ? "/account" : "/login";
  const label = viewer ? "Account" : "Sign in";

  return (
    <Link
      href={href}
      aria-current={isCurrent(pathname, href) ? "page" : undefined}
      onClick={onClick}
      className={`block ${linkClass(isCurrent(pathname, href), false)}`}
    >
      {label}
    </Link>
  );
}
