export function CatalogNotice({
  title,
  detail,
}: {
  title: string;
  detail: string;
}) {
  return (
    <div className="border border-line bg-paper-raised p-5">
      <h2 className="font-display text-2xl tracking-tight text-ink">{title}</h2>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-muted">{detail}</p>
    </div>
  );
}

export function CatalogFallback() {
  return <p className="text-sm text-muted">Loading the catalog…</p>;
}
