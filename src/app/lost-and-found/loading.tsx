import { Container } from "@/components/ui";

export default function Loading() {
  return (
    <>
      <div className="hero-glow border-b border-black/5">
        <div className="mx-auto max-w-6xl px-4 pb-12 pt-14 sm:px-6 sm:pt-20">
          <div className="h-10 w-2/3 animate-pulse rounded-xl bg-black/5 sm:h-14" />
          <div className="mt-5 h-5 w-1/2 animate-pulse rounded-lg bg-black/5" />
        </div>
      </div>
      <Container>
        <div role="status" aria-label="Loading items" className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="card overflow-hidden !p-0">
              <div className="aspect-[4/3] animate-pulse bg-black/5" />
              <div className="grid gap-3 p-5">
                <div className="h-4 w-1/3 animate-pulse rounded bg-black/5" />
                <div className="h-5 w-3/4 animate-pulse rounded bg-black/5" />
                <div className="h-4 w-full animate-pulse rounded bg-black/5" />
              </div>
            </div>
          ))}
        </div>
      </Container>
    </>
  );
}
