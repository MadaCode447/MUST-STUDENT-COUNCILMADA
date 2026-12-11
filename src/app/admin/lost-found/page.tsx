import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { Flash } from "@/components/ui";
import { fmtDate } from "@/lib/utils";
import { deleteLostFoundReportAction, markLostFoundReturnedAction, reviewLostFoundReportAction, adminReviewLostFoundClaimAction, updateLostFoundReportAction } from "@/actions/lost-found";

export const metadata = { title: "Lost & Found Management" };
export default async function AdminLostFound({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  await requirePermission("lostfound.manage");
  const sp = await searchParams;
  const [pending, reports, claims] = await Promise.all([
    db.lostFoundReport.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" } }),
    db.lostFoundReport.findMany({ orderBy: { createdAt: "desc" }, take: 100 }),
    db.lostFoundClaim.findMany({ where: { status: "PENDING" }, include: { report: true }, orderBy: { createdAt: "asc" } }),
  ]);
  return <div className="space-y-7"><Flash ok={sp.ok} error={sp.error} /><h1 className="text-2xl font-semibold">MUST Lost & Found</h1>
    <section className="card space-y-4"><h2 className="text-lg font-semibold">Reports awaiting approval ({pending.length})</h2>
      {pending.length === 0 && <p className="text-sm text-slate-500">No pending reports.</p>}
      {pending.map(r => <div key={r.id} className="rounded-xl border border-black/10 p-4"><div className="flex flex-wrap justify-between gap-2"><div><p className="font-semibold">{r.title}</p><p className="text-xs text-slate-500">{r.type} · {r.category} · {r.location} · {fmtDate(r.itemDate)}</p></div><span className="badge">pending</span></div><p className="mt-2 text-sm">{r.description}</p><p className="mt-2 text-xs text-slate-500">Reporter: {r.reporterName} · {r.reporterContact}</p>
        <div className="mt-3 flex gap-2"><form action={reviewLostFoundReportAction}><input type="hidden" name="id" value={r.id}/><input type="hidden" name="decision" value="APPROVE"/><button className="btn btn-sm">Approve & publish</button></form><form action={reviewLostFoundReportAction}><input type="hidden" name="id" value={r.id}/><input type="hidden" name="decision" value="REJECT"/><button className="btn btn-ghost btn-sm">Reject</button></form></div></div>)}
    </section>
    <section className="card space-y-4"><h2 className="text-lg font-semibold">Ownership claims awaiting review ({claims.length})</h2>
      {claims.length === 0 && <p className="text-sm text-slate-500">No pending claims.</p>}
      {claims.map(c => <div key={c.id} className="rounded-xl border border-black/10 p-4"><p className="font-semibold">{c.report.title} — {c.name}</p><p className="mt-1 text-sm text-slate-600">{c.contact} · {c.studentId || "No student ID provided"}</p><p className="mt-2 text-sm">{c.proof}</p><div className="mt-3 flex gap-2"><form action={adminReviewLostFoundClaimAction}><input type="hidden" name="claimId" value={c.id}/><input type="hidden" name="decision" value="ACCEPTED"/><button className="btn btn-sm">Accept claim</button></form><form action={adminReviewLostFoundClaimAction}><input type="hidden" name="claimId" value={c.id}/><input type="hidden" name="decision" value="REJECTED"/><button className="btn btn-ghost btn-sm">Reject claim</button></form></div></div>)}
    </section>
    <section className="card space-y-3"><h2 className="text-lg font-semibold">All reports ({reports.length})</h2>
      <div className="table-wrap"><table className="w-full text-sm"><thead><tr><th className="th">Item</th><th className="th">Type</th><th className="th">Status</th><th className="th">Reporter</th><th className="th">Actions</th></tr></thead><tbody>
        {reports.map(r => <tr key={r.id} className="border-t border-slate-100"><td className="td"><strong>{r.title}</strong><p className="text-xs text-slate-500">{r.location} · {fmtDate(r.createdAt)}</p></td><td className="td">{r.type}</td><td className="td">{r.status}</td><td className="td">{r.reporterName}<p className="text-xs text-slate-500">{r.reporterContact}</p></td><td className="td"><div className="flex flex-wrap gap-1">{r.status !== "RETURNED" && <form action={markLostFoundReturnedAction}><input type="hidden" name="id" value={r.id}/><button className="btn btn-ghost btn-sm">Mark returned</button></form>}<form action={deleteLostFoundReportAction}><input type="hidden" name="id" value={r.id}/><button className="btn btn-ghost btn-sm">Remove</button></form><details className="relative"><summary className="btn btn-ghost btn-sm cursor-pointer">Edit</summary><form action={updateLostFoundReportAction} className="absolute right-0 z-10 mt-2 w-72 space-y-2 rounded-xl border bg-white p-3 shadow-xl"><input type="hidden" name="id" value={r.id}/><label className="label">Title</label><input className="input" name="title" defaultValue={r.title} required/><label className="label">Description</label><textarea className="input" name="description" defaultValue={r.description} rows={3} required/><label className="label">Location</label><input className="input" name="location" defaultValue={r.location} required/>{r.type === "FOUND" && <><label className="label">Collection status</label><select className="input" name="collectionStatus" defaultValue={r.collectionStatus || "WITH_FINDER"}><option value="WITH_FINDER">Still with finder</option><option value="WITH_COUNCIL">Handed to Student Council</option><option value="WITH_SECURITY">Handed to security office</option></select></>}<button className="btn btn-sm w-full">Save changes</button></form></details></div></td></tr>)}
        {reports.length === 0 && <tr><td className="td" colSpan={5}>No reports yet.</td></tr>}
      </tbody></table></div>
    </section>
  </div>;
}
