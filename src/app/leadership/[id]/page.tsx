import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Container, PageHeader } from "@/components/ui";
import { fmtDate } from "@/lib/utils";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const holder = await db.officeholder.findUnique({ where: { id }, include: { position: true } });
  return { title: holder ? `${holder.name} | ${holder.position.title}` : "Representative profile" };
}

export default async function RepresentativeProfile({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const holder = await db.officeholder.findFirst({
    where: { id, isCurrent: true, position: { isActive: true } },
    include: { position: true },
  });
  if (!holder) notFound();

  const sections = [
    { title: "Personal statement", body: holder.statement },
    { title: "Achievements", body: holder.achievements },
    { title: "Priorities for this term", body: holder.priorities },
    { title: "Biography", body: holder.bio },
    { title: "Responsibilities", body: holder.position.responsibilities },
  ];

  return (
    <>
      <PageHeader title={holder.name} sub={holder.position.title}>
        <Link href="/leadership" className="mt-6 inline-flex text-sm font-bold text-must-700 hover:underline">← Back to all representatives</Link>
      </PageHeader>
      <Container>
        <div className="mx-auto max-w-4xl">
          <div className="flex flex-col gap-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:p-8">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {holder.photoUrl ? <img src={holder.photoUrl} alt={holder.name} className="h-32 w-32 rounded-2xl object-cover sm:h-40 sm:w-40" /> : <div className="grid h-32 w-32 shrink-0 place-items-center rounded-2xl bg-must-50 text-5xl font-extrabold text-must-700 sm:h-40 sm:w-40">{holder.name.slice(0, 1).toUpperCase()}</div>}
            <div>
              <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-must-700">{holder.position.title}</p>
              <h2 className="mt-2 text-3xl font-black tracking-tight text-slate-950 sm:text-4xl">{holder.name}</h2>
              <p className="mt-3 text-sm font-medium text-slate-500">Serving from {fmtDate(holder.termStart)} to {holder.termEnd ? fmtDate(holder.termEnd) : "Present"}</p>
              {holder.contactApproved && (holder.email || holder.phone) && <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-must-700">{holder.email && <a href={`mailto:${holder.email}`} className="hover:underline">{holder.email}</a>}{holder.phone && <a href={`tel:${holder.phone}`} className="hover:underline">{holder.phone}</a>}</div>}
            </div>
          </div>
          <div className="mt-8 grid gap-5 sm:grid-cols-2">
            {sections.filter((section) => section.body?.trim()).map((section) => (
              <section key={section.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
                <h3 className="text-lg font-extrabold tracking-tight text-slate-950">{section.title}</h3>
                <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-600">{section.body}</p>
              </section>
            ))}
          </div>
          {!sections.some((section) => section.body?.trim()) && <p className="mt-8 rounded-2xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">This representative has not added their profile information yet.</p>}
        </div>
      </Container>
    </>
  );
}
