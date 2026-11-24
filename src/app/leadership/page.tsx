import { db } from "@/lib/db";
import { Container, Empty, PageHeader } from "@/components/ui";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "Leadership" };

export default async function Leadership() {
  const positions = await db.position.findMany({
    where: { isActive: true }, orderBy: [{ displayOrder: "asc" }, { title: "asc" }],
    include: { holders: { where: { isCurrent: true } } },
  });
  const groups: [string, typeof positions][] = [
    ["Executive", positions.filter((p) => p.category === "EXECUTIVE")],
    ["Representatives", positions.filter((p) => p.category === "REPRESENTATIVE")],
    ["Faculty & departmental", positions.filter((p) => p.category === "FACULTY")],
    ["Other positions", positions.filter((p) => p.category === "OTHER")],
  ];
  return (
    <>
      <PageHeader title="Student Council Leadership" sub="Officeholders, responsibilities and terms of office." />
      <Container>
        {groups.filter(([, ps]) => ps.length).map(([name, ps]) => (
          <section key={name} className="mb-10">
            <h2 className="mb-4 text-2xl font-bold">{name}</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {ps.map((p) => (
                <article key={p.id} className="card" id={p.slug}>
                  <h3 className="text-lg font-semibold">{p.title}</h3>
                  {p.summary && <p className="mt-1 text-sm text-slate-600">{p.summary}</p>}
                  {p.responsibilities && <details className="mt-2 text-sm"><summary className="cursor-pointer font-medium text-must-600">Responsibilities</summary><p className="mt-1 whitespace-pre-line text-slate-600">{p.responsibilities}</p></details>}
                  <div className="mt-3 space-y-3">
                    {p.holders.length === 0 && <p className="rounded bg-slate-100 px-3 py-2 text-sm text-slate-500">Position currently vacant or not yet announced.</p>}
                    {p.holders.map((h) => (
                      <div key={h.id} className="flex gap-3 border-t border-slate-100 pt-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {h.photoUrl ? <img src={h.photoUrl} alt={h.name} className="h-16 w-16 rounded-full object-cover" /> : <div className="grid h-16 w-16 shrink-0 place-items-center rounded-full bg-must-50 text-xl font-bold text-must-600">{h.name[0]}</div>}
                        <div className="text-sm">
                          <p className="font-semibold">{h.name}</p>
                          <p className="text-xs text-slate-500">Term: {fmtDate(h.termStart)} – {h.termEnd ? fmtDate(h.termEnd) : "present"}</p>
                          {h.bio && <p className="mt-1 text-slate-600">{h.bio}</p>}
                          {h.contactApproved && (h.email || h.phone) && <p className="mt-1 text-xs text-slate-500">{[h.email, h.phone].filter(Boolean).join(" · ")}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
        {positions.length === 0 && <Empty>No positions published yet.</Empty>}
      </Container>
    </>
  );
}
