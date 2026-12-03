import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { Field, FileField, Flash, TextArea } from "@/components/ui";
import { saveSocietyAction, setSocietyStatusAction } from "@/actions/societies";

export default async function AdminSocieties({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const user = await requirePermission("societies.manage");
  const sp = await searchParams;
  const canApprove = can(user.role, "societies.approve");
  const [pending, all] = await Promise.all([
    db.society.findMany({ where: { status: "PENDING" }, orderBy: { createdAt: "asc" }, include: { leaders: { orderBy: { displayOrder: "asc" } } } }),
    db.society.findMany({ orderBy: [{ status: "asc" }, { name: "asc" }] }),
  ]);

  return (
    <div className="space-y-8">
      <Flash ok={sp.ok} error={sp.error} />
      <h1 className="text-2xl font-semibold">Societies & Organisations</h1>

      <section className="card space-y-4">
        <h2 className="text-lg font-semibold">Registration requests awaiting approval ({pending.length})</h2>
        {pending.length === 0 && <p className="text-sm text-slate-500">No pending requests.</p>}
        {pending.map((soc) => (
          <div key={soc.id} className="rounded-2xl border border-black/10 p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{soc.name}</p>
                <p className="text-sm text-slate-500">{soc.programme}</p>
              </div>
              <Link href={`/admin/societies/${soc.id}`} className="btn btn-ghost btn-sm">Open</Link>
            </div>
            <p className="mt-3 whitespace-pre-line text-sm text-slate-600">{soc.description}</p>
            {soc.leaders.length > 0 && <p className="mt-2 text-sm text-slate-600">Leadership: {soc.leaders.map((l) => `${l.role}: ${l.name}`).join(" · ")}</p>}
            <p className="mt-2 text-sm text-slate-500">Contact: {soc.contactName ?? "—"} {soc.contactEmail ? `· ${soc.contactEmail}` : ""} {soc.contactPhone ? `· ${soc.contactPhone}` : ""}</p>
            {canApprove ? (
              <div className="mt-4 flex flex-wrap items-end gap-3">
                <form action={setSocietyStatusAction}><input type="hidden" name="id" value={soc.id} /><input type="hidden" name="status" value="APPROVED" /><button className="btn btn-sm">Approve and publish</button></form>
                <form action={setSocietyStatusAction} className="flex flex-wrap items-end gap-2">
                  <input type="hidden" name="id" value={soc.id} /><input type="hidden" name="status" value="REJECTED" />
                  <div><label className="label" htmlFor={`reason-${soc.id}`}>Reason (optional)</label><input id={`reason-${soc.id}`} name="reason" className="input" /></div>
                  <button className="btn btn-ghost btn-sm">Reject</button>
                </form>
              </div>
            ) : <p className="mt-3 text-xs text-slate-500">Only the Super Administrator can approve or reject requests.</p>}
          </div>
        ))}
      </section>

      <section className="card">
        <h2 className="mb-4 text-lg font-semibold">All societies</h2>
        <div className="table-wrap">
          <table className="w-full text-sm">
            <thead><tr><th className="th">Society</th><th className="th">Programme</th><th className="th">Status</th><th className="th"></th></tr></thead>
            <tbody>
              {all.length === 0 && <tr><td className="td" colSpan={4}>No societies yet.</td></tr>}
              {all.map((soc) => (
                <tr key={soc.id} className="border-t border-slate-100">
                  <td className="td">{soc.name}</td>
                  <td className="td">{soc.programme}</td>
                  <td className="td"><span className="badge">{soc.status.toLowerCase()}</span></td>
                  <td className="td"><Link href={`/admin/societies/${soc.id}`} className="btn btn-ghost btn-sm">Manage</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <details className="card">
        <summary className="cursor-pointer font-semibold">Create a society directly (publishes immediately)</summary>
        <form action={saveSocietyAction} className="mt-4 grid gap-3 md:grid-cols-2">
          <Field label="Society name" name="name" required />
          <Field label="Academic programme" name="programme" required />
          <div className="md:col-span-2"><TextArea label="Description" name="description" rows={4} /></div>
          <div className="md:col-span-2"><TextArea label="Objectives" name="objectives" rows={3} /></div>
          <Field label="Contact person" name="contactName" />
          <Field label="Contact email" name="contactEmail" type="email" />
          <Field label="Contact phone" name="contactPhone" />
          <div className="md:col-span-2"><FileField label="Logo" name="logo" /></div>
          <div className="md:col-span-2"><button className="btn">Create society</button></div>
        </form>
      </details>
    </div>
  );
}
