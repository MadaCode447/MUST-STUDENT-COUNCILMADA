import { db } from "@/lib/db";
import { Container, DemoTag, Empty, PageHeader } from "@/components/ui";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "Document Centre" };

const LABELS: Record<string, string> = {
  CONSTITUTION: "Constitution", POLICY: "Council policies", MEETING_SUMMARY: "Meeting summaries", FINANCIAL_REPORT: "Approved financial reports",
  ELECTION_GUIDELINES: "Election guidelines", ANNUAL_REPORT: "Annual reports", UNIVERSITY_NOTICE: "University notices",
};

export default async function Documents() {
  const docs = await db.document.findMany({ where: { isPublic: true }, orderBy: { publishedAt: "desc" } });
  return (
    <>
      <PageHeader title="Document Centre" sub="Constitution, policies, reports and notices, open to every student." />
      <Container>
        {docs.length === 0 && <Empty>No documents published yet.</Empty>}
        {Object.entries(LABELS).map(([cat, label]) => {
          const items = docs.filter((d) => d.category === cat);
          if (!items.length) return null;
          return (
            <section key={cat} className="mb-8"><h2 className="mb-3 text-xl font-bold">{label}</h2>
              <ul className="space-y-2">{items.map((d) => (
                <li key={d.id} className="card flex items-center justify-between gap-3 !py-3">
                  <div><p className="font-medium">{d.title}{d.isDemo && <DemoTag />}</p>{d.description && <p className="text-sm text-slate-500">{d.description}</p>}<p className="text-xs text-slate-400">{fmtDate(d.publishedAt)}</p></div>
                  <a href={d.fileUrl} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm shrink-0">Open</a>
                </li>))}</ul></section>
          );
        })}
      </Container>
    </>
  );
}
