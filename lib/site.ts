export const shop = {
  name: "Jaiyu Printing Shop",
  domain: "print.jaiyu.com",
  description:
    "Digital and offset printing for cards, flyers, booklets, and large format, with same-day through standard turnaround.",
} as const;

export const customerNav = [
  { href: "/services", label: "Services & Products" },
  { href: "/order", label: "Place an Order" },
  { href: "/track", label: "Track Order" },
] as const;

export const adminNav = { href: "/admin", label: "Admin" } as const;

export const siteNav = [...customerNav, { href: "/account", label: "Account" }] as const;

export const turnaround = [
  {
    time: "Same day",
    detail:
      "Simple digital jobs submitted before noon, when the stock is already on the shelf.",
  },
  {
    time: "1–2 business days",
    detail: "Standard color work: cards, flyers, postcards, and short documents.",
  },
  {
    time: "3–5 business days",
    detail:
      "Bindery, large format, and jobs that need folding, trimming, or mounting.",
  },
] as const;

export const capabilities = [
  {
    title: "Cards & stationery",
    detail: "Business cards, letterhead, and envelopes on common house stocks.",
  },
  {
    title: "Flyers & posters",
    detail: "Single-sheet color pieces, from handouts up to poster size.",
  },
  {
    title: "Booklets & catalogs",
    detail: "Saddle-stitched programs, booklets, and short catalogs.",
  },
  {
    title: "Banners & signs",
    detail: "Large-format prints for events, windows, and job sites.",
  },
  {
    title: "Labels & stickers",
    detail: "Cut labels and sticker sheets for packaging and handouts.",
  },
  {
    title: "Short-run packaging",
    detail: "Presentation folders and small packaging runs without a long setup.",
  },
] as const;
