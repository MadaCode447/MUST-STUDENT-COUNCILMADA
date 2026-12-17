import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { phaseOf } from "@/lib/elections";
import { archiveElectionAction, restoreElectionAction, saveElectionAction } from "@/actions/admin";
import { Check, Field, Flash, TextArea } from "@/components/ui";
import { fmtDateTime } from "@/lib/utils";

export default async function AdminElections({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const q = await searchParams;
  await requirePermission("elections.manage");
  const [active, archived] = await Promise.all([
    db.election.findMany({ where: { archivedAt: null }, orderBy: { opensAt: "desc" } }),
    db.election.findMany({ where: { archivedAt: { not: null } }, orderBy: { archivedAt: "desc" } }),
  ]);
  const now = new Date();
  const electionCard = (e: (typeof active)[number], isArchived = false) => (
    <div key={e.id} className="card">
      <Link href={`/admin/elections/${e.id}`} className="block hover:opacity-80">
        <p className="font-semibold">{e.title} <span className="badge">{isArchived ? "archived" : phaseOf(e).toLowerCase()}</span></p>
        <p className="text-sm text-slate-500">{fmtDateTime(e.opensAt)} → {fmtDateTime(e.closesAt)}</p>
      </Link>
      {isArchived ? (
        <details className="mt-3 border-t border-slate-100 pt-3">
          <summary className="cursor-pointer text-sm font-medium text-must-600">Restore election</summary>
          <p className="mt-2 text-xs text-slate-500">Restoring makes this election visible in the normal lists again. Its voting history remains unchanged.</p>
          <form action={restoreElectionAction} className="mt-2">
            <input type="hidden" name="id" value={e.id} />
            <button className="btn btn-sm">Confirm restore</button>
          </form>
        </details>
      ) : e.closesAt <= now ? (
        <details className="mt-3 border-t border-slate-100 pt-3">
          <summary className="cursor-pointer text-sm font-medium text-amber-700">Archive past election</summary>
          <p className="mt-2 text-xs text-slate-500">This hides the election from students' active list. Candidates, ballots, vote records and published results are preserved and remain accessible to administrators.</p>
          <form action={archiveElectionAction} className="mt-2">
            <input type="hidden" name="id" value={e.id} />
            <button className="btn btn-sm">Confirm archive</button>
          </form>
        </details>
      ) : null}
    </div>
  );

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

      <section className="mt-6 space-y-3">
        <h2 className="text-lg font-semibold">Active and past elections</h2>
        {active.length === 0 && <p className="text-sm text-slate-500">No active elections.</p>}
        {active.map((e) => electionCard(e))}
      </section>

      <section className="mt-8 space-y-3">
        <h2 className="text-lg font-semibold">Archived elections <span className="badge">{archived.length}</span></h2>
        <p className="text-sm text-slate-500">Archived elections are hidden from students but retained here with their complete voting history and results.</p>
        {archived.length === 0 && <p className="text-sm text-slate-500">No elections have been archived.</p>}
        {archived.map((e) => electionCard(e, true))}
      </section>
    </>
  );
}
