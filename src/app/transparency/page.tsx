import { db } from "@/lib/db";
import { Container, DemoTag, Empty, PageHeader } from "@/components/ui";
import { fmtDate, mwk } from "@/lib/utils";

export const metadata = { title: "Financial Transparency" };

export default async function Transparency() {
  const reports = await db.financialReport.findMany({ where: { approvedAt: { not: null } }, orderBy: { approvedAt: "desc" }, include: { lines: true } });
  const sum = (r: (typeof reports)[number], t: "INCOME" | "EXPENSE") => r.lines.filter((l) => l.type === t).reduce((n, l) => n + Number(l.amount), 0);
  return (
    <>
      <PageHeader title="Financial Transparency" sub="Approved income and expenditure summaries." />
      <Container>
        {reports.length === 0 && <Empty>No approved financial reports have been published yet.</Empty>}
        <div className="space-y-6">
          {reports.map((r) => (
            <article key={r.id} className="card">
              <h2 className="text-xl font-semibold">{r.title}{r.isDemo && <DemoTag />}</h2>
              <p className="text-sm text-slate-500">Period: {r.period} · Approved {fmtDate(r.approvedAt!)} by {r.approvedBy}</p>
              <div className="mt-3 grid gap-4 md:grid-cols-2">
                {(["INCOME", "EXPENSE"] as const).map((t) => (
                  <div key={t}><h3 className="font-semibold">{t === "INCOME" ? "Income" : "Expenditure"}</h3>
                    <table className="mt-1 w-full text-sm"><tbody>{r.lines.filter((l) => l.type === t).map((l) => <tr key={l.id} className="border-t border-slate-100"><td className="py-1">{l.label}</td><td className="py-1 text-right">{mwk(Number(l.amount))}</td></tr>)}
                      <tr className="border-t-2 border-slate-300 font-semibold"><td className="py-1">Total</td><td className="py-1 text-right">{mwk(sum(r, t))}</td></tr></tbody></table></div>
                ))}
              </div>
              <p className="mt-3 text-sm font-medium">Net: {mwk(sum(r, "INCOME") - sum(r, "EXPENSE"))}</p>
              {r.fileUrl && <a href={r.fileUrl} className="mt-2 inline-block text-sm text-must-600 underline">Full report (PDF)</a>}
            </article>
          ))}
        </div>
      </Container>
    </>
  );
}
