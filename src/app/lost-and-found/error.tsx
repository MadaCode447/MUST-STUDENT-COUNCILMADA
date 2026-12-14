"use client";

export default function LostFoundError({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <h1 className="text-3xl font-semibold">We couldn't load Lost &amp; Found</h1>
      <p className="mt-3 text-slate-600">Something went wrong on our side. Your reports are safe. Check your connection and try again.</p>
      <button onClick={reset} className="btn mt-6">Try again</button>
    </div>
  );
}
