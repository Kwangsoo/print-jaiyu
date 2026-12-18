import type { ReactNode } from "react";
import { Suspense } from "react";
import { AccountNav } from "@/components/account-nav";
import { currentPath, requireUser } from "@/lib/guard";

export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6 lg:py-16">
      <Suspense fallback={<AccountLoading />}>
        <AccountShell>{children}</AccountShell>
      </Suspense>
    </div>
  );
}

async function AccountShell({ children }: { children: ReactNode }) {
  const user = await requireUser();
  const pathname = (await currentPath()).split("?")[0] || "/account";

  return (
    <div>
      <p className="text-sm font-medium tracking-[0.14em] text-accent uppercase">Account</p>
      <h1 className="mt-3 font-display text-4xl tracking-tight text-ink sm:text-5xl">{user.name}</h1>
      <p className="mt-3 text-sm text-muted">{user.email}</p>
      <div className="mt-8 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10">
        <AccountNav pathname={pathname} />
        <div className="mt-8 min-w-0 lg:mt-0">{children}</div>
      </div>
    </div>
  );
}

function AccountLoading() {
  return (
    <div className="animate-pulse">
      <div className="h-4 w-24 bg-line" />
      <div className="mt-4 h-10 w-64 bg-line" />
      <div className="mt-8 h-40 bg-line/70" />
    </div>
  );
}
