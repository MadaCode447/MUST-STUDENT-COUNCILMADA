"use client";

import { useEffect } from "react";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error("Page error:", error);
  }, [error]);

  return (
    <section className="mx-auto flex min-h-[65vh] max-w-3xl flex-col items-center justify-center px-6 py-20 text-center">
      <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-[var(--accent-soft)] text-3xl" aria-hidden="true">⚠️</div>
      <p className="mb-3 text-sm font-semibold uppercase tracking-[0.16em] text-[var(--accent)]">MUST Student Council</p>
      <h1 className="mb-4 text-3xl font-bold sm:text-4xl">We’ll be back soon!</h1>
      <p className="mb-8 max-w-xl text-base leading-7 text-[var(--muted)]">Sorry for the inconvenience, but this page is having a temporary problem. Please try again in a moment. The rest of the website may still be available.</p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        <button type="button" onClick={() => reset()} className="btn">Try again</button>
        <a href="/" className="btn btn-ghost">Go to homepage</a>
      </div>
      {error.digest ? <p className="mt-8 text-xs text-[var(--subtle)]">Reference: {error.digest}</p> : null}
    </section>
  );
}
