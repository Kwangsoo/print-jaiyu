"use client";

export default function AccountError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="border border-accent/40 bg-paper-raised p-5">
      <h2 className="font-display text-2xl text-ink">This page could not be loaded</h2>
      <p className="mt-2 text-sm text-muted">Reload it, or sign in again if the session expired.</p>
      <button
        type="button"
        onClick={reset}
        className="mt-4 inline-flex h-11 items-center justify-center rounded-full bg-ink px-5 text-sm font-medium text-paper"
      >
        Try again
      </button>
    </div>
  );
}
