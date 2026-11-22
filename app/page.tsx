import Link from "next/link";
import { capabilities, shop, turnaround } from "@/lib/site";

export default function HomePage() {
  return (
    <>
      <section className="mx-auto grid max-w-6xl items-start gap-12 px-5 py-14 sm:px-6 lg:grid-cols-[1.15fr_0.85fr] lg:py-20">
        <div>
          <p className="text-sm font-medium tracking-[0.14em] text-accent uppercase">
            Digital and larger color runs
          </p>
          <h1 className="mt-4 max-w-xl font-display text-4xl leading-[1.05] tracking-tight text-ink sm:text-6xl">
            Printed work, on a date you can plan around.
          </h1>
          <p className="mt-6 max-w-xl text-lg leading-8 text-muted">
            {shop.name} prints business cards, flyers, booklets, banners, and
            short-run packaging. Same-day digital jobs leave the same afternoon
            when the file is in before noon. Standard color work is ready in one
            to two business days. Finishing and large format take three to five.
          </p>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/order"
              className="inline-flex h-12 items-center justify-center rounded-full bg-ink px-6 text-sm font-medium text-paper hover:bg-press"
            >
              Place an Order
            </Link>
            <Link
              href="/services"
              className="inline-flex h-12 items-center justify-center rounded-full border border-ink/15 bg-paper-raised px-6 text-sm font-medium text-ink hover:border-ink/40"
            >
              Services & Products
            </Link>
          </div>
        </div>

        <aside className="border border-ink/15 bg-paper-raised p-6 shadow-[6px_6px_0_0_rgba(28,25,22,0.06)] sm:p-8">
          <p className="text-xs font-medium tracking-[0.16em] text-press uppercase">
            Turnaround
          </p>
          <ol className="mt-6 divide-y divide-line">
            {turnaround.map((item, index) => (
              <li key={item.time} className="py-4 first:pt-0 last:pb-0">
                <p className="text-xs text-muted">0{index + 1}</p>
                <p className="mt-1 font-display text-2xl tracking-tight text-ink">
                  {item.time}
                </p>
                <p className="mt-1 text-sm leading-6 text-muted">{item.detail}</p>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-xs leading-5 text-muted">
            The clock starts once we have a print-ready file. Rush slots depend
            on the queue that day.
          </p>
        </aside>
      </section>

      <section
        aria-labelledby="capabilities-heading"
        className="border-t border-line"
      >
        <div className="mx-auto max-w-6xl px-5 py-14 sm:px-6 lg:py-16">
          <div className="max-w-2xl">
            <h2
              id="capabilities-heading"
              className="font-display text-3xl tracking-tight text-ink sm:text-4xl"
            >
              What the shop can run
            </h2>
            <p className="mt-3 text-base leading-7 text-muted">
              House stocks and common finishes cover most jobs. Specialty paper,
              foil, and unusual sizes are quoted before we schedule them.
            </p>
          </div>
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {capabilities.map((item) => (
              <li
                key={item.title}
                className="border border-line bg-paper-raised p-5"
              >
                <h3 className="font-display text-xl tracking-tight text-ink">
                  {item.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-muted">{item.detail}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
