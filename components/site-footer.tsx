import Link from "next/link";
import { adminNav, shop, siteNav } from "@/lib/site";

const copyrightYear = 2026;

export function SiteFooter({
  showAdmin = false,
  storeName = shop.name,
  tagline = "",
}: {
  showAdmin?: boolean;
  storeName?: string;
  tagline?: string;
}) {
  const [services, order, track, account] = siteNav;
  const links = showAdmin ? [services, order, track, adminNav, account] : siteNav;

  return (
    <footer className="mt-auto border-t border-line bg-ink text-paper print:hidden">
      <div className="mx-auto grid max-w-6xl gap-10 px-5 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr]">
        <div>
          <p className="font-display text-2xl tracking-tight">{storeName}</p>
          <p className="mt-3 max-w-md text-sm leading-6 text-paper/75">
            {tagline ||
              "Short-run digital printing and larger color jobs. Send a print-ready PDF with fonts embedded, and we confirm the date before the job starts."}
          </p>
        </div>
        <div className="md:justify-self-end">
          <p className="text-xs font-medium tracking-[0.16em] text-paper/60 uppercase">
            On this site
          </p>
          <ul className="mt-4 grid gap-2 text-sm">
            {links.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="hover:text-white">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-5 py-4 text-xs text-paper/60 sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <p>
            © {copyrightYear} {storeName}
          </p>
          <p>{shop.domain}</p>
        </div>
      </div>
    </footer>
  );
}
