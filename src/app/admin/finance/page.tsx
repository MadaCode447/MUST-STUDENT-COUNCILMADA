import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { addFinanceLineAction, approveReportAction, saveReportAction } from "@/actions/admin";
import { Field, Flash, Select } from "@/components/ui";
import { mwk } from "@/lib/utils";

export default async function AdminFinance({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const q = await searchParams;
  await requirePermission("finance.manage");
  const reports = await db.financialReport.findMany({ orderBy: { createdAt: "desc" }, include: { lines: true } });
  return (
    <>
      <h1 className="text-2xl font-bold">Financial reports</h1>
      <p className="text-sm text-slate-500">Only approved reports appear on the public Transparency page. Approved reports are locked.</p>
      <Flash {...q} />
      <form action={saveReportAction} className="card mt-4 grid gap-3 md:grid-cols-3"><Field label="Title" name="title" required /><Field label="Period (e.g. Semester 1 2026)" name="period" required /><div className="self-end"><button className="btn">Create report</button></div></form>
      <div className="mt-6 space-y-4">{reports.map((r) => (
        <div key={r.id} className="card"><p className="font-semibold">{r.title} · {r.period} {r.approvedAt ? <span className="badge !bg-green-100 !text-green-800">approved</span> : <span className="badge">draft</span>}</p>
          <ul className="mt-2 text-sm">{r.lines.map((l) => <li key={l.id}>{l.type === "INCOME" ? "＋" : "－"} {l.label}: {mwk(Number(l.amount))}</li>)}</ul>
          {!r.approvedAt && <>
            <form action={addFinanceLineAction} className="mt-3 grid gap-2 md:grid-cols-4"><input type="hidden" name="reportId" value={r.id} />
              <Select label="Type" name="type" options={[["INCOME", "Income"], ["EXPENSE", "Expense"]]} /><Field label="Description" name="label" required /><Field label="Amount (MWK)" name="amount" type="number" required /><div className="self-end"><button className="btn btn-sm">Add line</button></div></form>
            <form action={approveReportAction} className="mt-3 flex items-end gap-2"><input type="hidden" name="id" value={r.id} /><Field label="Approved by (e.g. Finance Committee)" name="approvedBy" /><button className="btn btn-gold">Approve & publish</button></form></>}
        </div>))}</div>
    </>
  );
}