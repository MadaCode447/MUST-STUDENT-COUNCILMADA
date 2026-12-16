import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { phaseOf } from "@/lib/elections";
import { deleteElectionAction, saveElectionAction } from "@/actions/admin";
import { Check, Field, Flash, TextArea } from "@/components/ui";
import { fmtDateTime } from "@/lib/utils";

export default async function AdminElections({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const q = await searchParams;
  await requirePermission("elections.manage");
  const list = await db.election.findMany({ orderBy: { opensAt: "desc" } });
  return (
    <>
      <h1 className="text-2xl font-bold">Elections</h1>
      <Flash {...q} />
      <details className="card mt-4"><summary className="cursor-pointer font-semibold">+ New election</summary>
        <form action={saveElectionAction} className="mt-3 space-y-3">
          <Field label="Title" name="title" required /><TextArea label="Description" name="description" rows={3} />
          <div className="grid gap-3 md:grid-cols-2"><Field label="Opens (Malawi time)" name="opensAt" type="datetime-local" required /><Field label="Closes" name="closesAt" type="datetime-local" required /></div>
          <Field label="Guidelines PDF link (optional)" name="guidelinesUrl" />
          <Check name="isPublished" label="Publish (visible to students; ballot freezes when voting opens)" />
          <button className="btn">Create</button></form></details>
      <div className="mt-6 space-y-3">
        {list.map((e) => (
          <div key={e.id} className="card">
            <Link href={`/admin/elections/${e.id}`} className="block hover:opacity-80">
              <p className="font-semibold">{e.title} <span className="badge">{phaseOf(e).toLowerCase()}</span></p>
              <p className="text-sm text-slate-500">{fmtDateTime(e.opensAt)} → {fmtDateTime(e.closesAt)}</p>
            </Link>
            {!e.isPublished && e.opensAt > new Date() && (
              <details className="mt-3 border-t border-slate-100 pt-3">
                <summary className="cursor-pointer text-sm font-medium text-red-700">Delete draft election</summary>
                <p className="mt-2 text-xs text-slate-500">Only unpublished elections with no voting activity can be deleted. Published or past elections are retained for transparency and audit purposes.</p>
                <form action={deleteElectionAction} className="mt-2">
                  <input type="hidden" name="id" value={e.id} />
                  <button className="btn btn-danger btn-sm">Confirm delete election</button>
                </form>
              </details>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
