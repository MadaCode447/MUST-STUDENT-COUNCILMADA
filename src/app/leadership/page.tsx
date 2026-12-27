import Link from "next/link";
import { db } from "@/lib/db";
import { Container, Empty, PageHeader } from "@/components/ui";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "Student Council Leadership" };

export default async function Leadership() {
  const positions = await db.position.findMany({
    where: { isActive: true },
    orderBy: [{ displayOrder: "asc" }, { title: "asc" }],
    include: { holders: { where: { isCurrent: true }, orderBy: { termStart: "desc" } } },
  });
  const groups: [string, typeof positions][] = [
    ["Executive", positions.filter((p) => p.category === "EXECUTIVE")],
    ["Representatives", positions.filter((p) => p.category === "REPRESENTATIVE")],
    ["Faculty & departmental", positions.filter((p) => p.category === "FACULTY")],
    ["Other positions", positions.filter((p) => p.category === "OTHER")],
  ];

  return (
    <>
      <PageHeader title="Student Council Leadership" sub="Meet your representatives, learn what they stand for, and follow the work they are committed to delivering." />
      <Container>
        {groups.filter(([, items]) => items.length).map(([group, items]) => (
          <section key={group} className="mb-12">
            <div className="mb-5 flex items-end justify-between gap-3">
              <h2 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{group}</h2>
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">{items.length} {items.length === 1 ? "position" : "positions"}</span>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((position) => (
                <div key={position.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg">
                  <div className="h-1.5 bg-must-600" />
                  <div className="p-5">
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-must-700">{position.title}</p>
                    {position.summary && <p className="mt-2 text-sm leading-relaxed text-slate-600">{position.summary}</p>}
                    {position.holders.length === 0 ? (
                      <p className="mt-5 rounded-xl bg-slate-50 px-3 py-3 text-sm text-slate-500">Position currently vacant or not yet announced.</p>
                    ) : (
                      <div className="mt-4 space-y-4">
                        {position.holders.map((holder) => (
                          <Link key={holder.id} href={`/leadership/${holder.id}`} className="group flex items-center gap-3 rounded-xl border border-slate-100 p-3 transition hover:border-must-200 hover:bg-must-50/50 focus:outline-none focus:ring-2 focus:ring-must-500">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            {holder.photoUrl ? <img src={holder.photoUrl} alt={holder.name} className="h-16 w-16 shrink-0 rounded-xl object-cover" /> : <div className="grid h-16 w-16 shrink-0 place-items-center rounded-xl bg-must-50 text-2xl font-extrabold text-must-700">{holder.name.slice(0, 1).toUpperCase()}</div>}
                            <div className="min-w-0 flex-1">
                              <h3 className="text-lg font-extrabold leading-tight tracking-tight text-slate-950 group-hover:text-must-700">{holder.name}</h3>
                              <p className="mt-1 text-xs font-medium text-slate-500">Term: {fmtDate(holder.termStart)} – {holder.termEnd ? fmtDate(holder.termEnd) : "Present"}</p>
                              <span className="mt-2 inline-flex items-center text-xs font-bold text-must-700">View profile <span aria-hidden="true" className="ml-1 transition-transform group-hover:translate-x-1">→</span></span>
                            </div>
                          </Link>
                        ))}
                      </div>
                    )}
                    {position.responsibilities && <p className="mt-4 border-t border-slate-100 pt-3 text-xs leading-relaxed text-slate-500"><span className="font-bold text-slate-700">Role:</span> {position.responsibilities}</p>}
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
        {positions.length === 0 && <Empty>No positions published yet.</Empty>}
      </Container>
    </>
  );
}
