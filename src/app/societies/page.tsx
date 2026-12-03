import Link from "next/link";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { Container, Empty, Flash, PageHeader } from "@/components/ui";

export const metadata = { title: "Societies & Organisations" };

export default async function Societies({ searchParams }: { searchParams: Promise<{ q?: string; programme?: string; ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const term = (sp.q ?? "").trim();
  const programme = (sp.programme ?? "").trim();
  const user = await getUser();

  const [items, programmes] = await Promise.all([
    db.society.findMany({
      where: {
        status: "APPROVED",
        ...(programme ? { programme } : {}),
        ...(term ? { OR: [{ name: { contains: term, mode: "insensitive" } }, { programme: { contains: term, mode: "insensitive" } }] } : {}),
      },
      orderBy: { name: "asc" },
    }),
    db.society.findMany({ where: { status: "APPROVED" }, distinct: ["programme"], select: { programme: true }, orderBy: { programme: "asc" } }),
  ]);

  return (
    <>
      <PageHeader title="Societies & Organisations" sub="Academic programme societies that represent students across MUST. Find your programme's society, follow its activities and events.">
        <div className="mt-8 flex flex-wrap gap-3">
          {user ? <Link href="/societies/register" className="btn">Register your society</Link> : <Link href="/login" className="btn btn-ghost">Log in to register a society</Link>}
        </div>
      </PageHeader>
      <Container>
        <Flash ok={sp.ok} error={sp.error} />

        <form method="get" className="card mb-8 grid gap-3 md:grid-cols-[1fr_280px_auto] md:items-end">
          <div>
            <label htmlFor="q" className="label">Search by society or programme</label>
            <input id="q" name="q" defaultValue={term} placeholder="e.g. Meteorological" className="input" />
          </div>
          <div>
            <label htmlFor="programme" className="label">Academic programme</label>
            <select id="programme" name="programme" defaultValue={programme} className="input">
              <option value="">All programmes</option>
              {programmes.map((p) => <option key={p.programme} value={p.programme}>{p.programme}</option>)}
            </select>
          </div>
          <div className="flex gap-2">
            <button className="btn">Search</button>
            {(term || programme) && <Link href="/societies" className="btn btn-ghost">Clear</Link>}
          </div>
        </form>

        {items.length === 0 ? (
          <Empty>No approved societies match your search yet.</Empty>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {items.map((soc) => (
              <Link key={soc.id} href={`/societies/${soc.slug}`} className="card group flex flex-col transition duration-300 hover:-translate-y-1 hover:shadow-lift">
                <div className="flex items-center gap-4">
                  {soc.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={soc.logoUrl} alt={`${soc.name} logo`} className="h-16 w-16 flex-none rounded-2xl object-cover" />
                  ) : (
                    <div className="flex h-16 w-16 flex-none items-center justify-center rounded-2xl bg-[#1d1d1f] text-lg font-semibold text-white">
                      {soc.name.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0">
                    <h2 className="text-lg font-semibold leading-snug">{soc.name}</h2>
                    <p className="text-xs text-slate-500">{soc.programme}</p>
                  </div>
                </div>
                <p className="mt-4 line-clamp-3 text-sm leading-relaxed text-slate-600">{soc.description}</p>
                <span className="mt-auto pt-4 text-sm font-medium text-must-600 transition group-hover:translate-x-1">View society →</span>
              </Link>
            ))}
          </div>
        )}
      </Container>
    </>
  );
}
