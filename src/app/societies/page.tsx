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
      <PageHeader title="Societies & Organisations" sub="Find your academic community at MUST. Explore programme societies, meet fellow students and discover the work happening across campus.">
        <div className="mt-8 flex flex-wrap items-center gap-3">
          {user ? <Link href="/societies/register" className="btn">Register your society</Link> : <Link href="/login" className="btn btn-ghost">Log in to register a society</Link>}
          <span className="font-mono text-xs uppercase tracking-[.18em] text-white/75">Student communities / MUST</span>
        </div>
      </PageHeader>
      <Container>
        <Flash ok={sp.ok} error={sp.error} />

        <section className="mb-8 overflow-hidden rounded-3xl border border-[#eadcc8] bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#f0e7dc] px-5 py-4 sm:px-7">
            <div>
              <p className="font-mono text-[10px] font-semibold uppercase tracking-[.2em] text-[#c66a19]">Directory / 01</p>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-[#25170f]">Find your community</h2>
            </div>
            <span className="rounded-full bg-[#fff4e8] px-3 py-1.5 font-mono text-xs text-[#9b4e12]">{items.length.toString().padStart(2, "0")} societies</span>
          </div>
          <form method="get" className="grid gap-4 p-5 sm:p-7 md:grid-cols-[minmax(0,1fr)_minmax(220px,.7fr)_auto] md:items-end">
            <div>
              <label htmlFor="q" className="mb-2 block font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-600">Search directory</label>
              <input id="q" name="q" defaultValue={term} placeholder="Search society or programme..." className="input min-h-12 w-full" />
            </div>
            <div>
              <label htmlFor="programme" className="mb-2 block font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-600">Programme filter</label>
              <select id="programme" name="programme" defaultValue={programme} className="input min-h-12 w-full">
                <option value="">All programmes</option>
                {programmes.map((p) => <option key={p.programme} value={p.programme}>{p.programme}</option>)}
              </select>
            </div>
            <div className="flex gap-2">
              <button className="btn min-h-12">Search</button>
              {(term || programme) && <Link href="/societies" className="btn btn-ghost min-h-12">Clear</Link>}
            </div>
          </form>
        </section>

        {items.length === 0 ? (
          <Empty>No approved societies match your search yet.</Empty>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {items.map((soc, index) => (
              <Link key={soc.id} href={`/societies/${soc.slug}`} className="group relative flex min-h-[290px] flex-col overflow-hidden rounded-[1.6rem] border border-[#eadcc8] bg-white p-5 shadow-[0_8px_28px_rgba(55,35,15,.045)] transition duration-300 hover:-translate-y-1 hover:border-[#e8a45d] hover:shadow-[0_18px_42px_rgba(55,35,15,.11)] sm:p-6">
                <div className="mb-5 flex items-center justify-between">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-[.2em] text-[#c66a19]">Community / {String(index + 1).padStart(2, "0")}</span>
                  <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_0_4px_rgba(16,185,129,.1)]" aria-label="Approved society" />
                </div>
                <div className="flex items-start gap-4">
                  {soc.logoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={soc.logoUrl} alt={`${soc.name} logo`} className="h-[76px] w-[76px] flex-none rounded-2xl border border-slate-100 bg-slate-50 object-cover" />
                  ) : (
                    <div className="flex h-[76px] w-[76px] flex-none items-center justify-center rounded-2xl bg-[#182b36] font-mono text-xl font-bold tracking-tight text-white">
                      {soc.name.split(" ").slice(0, 2).map((w) => w[0]).join("").toUpperCase()}
                    </div>
                  )}
                  <div className="min-w-0 pt-1">
                    <h2 className="text-xl font-extrabold leading-[1.18] tracking-[-.035em] text-[#25170f] transition-colors group-hover:text-[#a95112]">{soc.name}</h2>
                    <p className="mt-2 font-mono text-[11px] leading-relaxed text-slate-500">{soc.programme}</p>
                  </div>
                </div>
                <p className="mt-5 line-clamp-3 text-[14px] leading-7 text-slate-600">{soc.description}</p>
                <div className="mt-auto flex items-center justify-between border-t border-[#f1e9df] pt-5">
                  <span className="font-mono text-[11px] font-semibold uppercase tracking-[.13em] text-[#a95112]">Explore society</span>
                  <span className="grid h-9 w-9 place-items-center rounded-full bg-[#fff2e4] text-lg text-[#a95112] transition group-hover:translate-x-1 group-hover:bg-[#f27a16] group-hover:text-white" aria-hidden="true">↗</span>
                </div>
              </Link>
            ))}
          </div>
        )}
      </Container>
    </>
  );
}
