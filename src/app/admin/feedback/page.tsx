import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { fmtDate } from "@/lib/utils";

export default async function AdminFeedback() {
  const me = await requirePermission("feedback.review");
  // Confidential items are filtered out in the query itself for roles without access.
  const items = await db.feedback.findMany({
    where: can(me.role, "feedback.confidential") ? {} : { confidential: false },
    orderBy: { createdAt: "desc" }, take: 100,
    select: { id: true, referenceNo: true, type: true, subject: true, status: true, confidential: true, createdAt: true },
  });
  return (
    <>
      <h1 className="text-2xl font-bold">Complaints & suggestions</h1>
      <div className="card mt-4 overflow-x-auto !p-0"><table className="w-full"><thead><tr><th className="th">Ref</th><th className="th">Subject</th><th className="th">Type</th><th className="th">Status</th><th className="th">Date</th></tr></thead><tbody>
        {items.map((f) => <tr key={f.id} className="border-t border-slate-100"><td className="td font-mono text-xs">{f.referenceNo}</td><td className="td"><Link href={`/admin/feedback/${f.id}`} className="text-must-700 hover:underline">{f.subject}</Link> {f.confidential && "🔒"}</td><td className="td">{f.type.toLowerCase()}</td><td className="td">{f.status.replace("_", " ").toLowerCase()}</td><td className="td">{fmtDate(f.createdAt)}</td></tr>)}
        {items.length === 0 && <tr><td className="td text-slate-500" colSpan={5}>Nothing here.</td></tr>}</tbody></table></div>
    </>
  );
}
