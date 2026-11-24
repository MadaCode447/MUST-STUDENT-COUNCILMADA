import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { phaseOf } from "@/lib/elections";
import { saveElectionAction } from "@/actions/admin";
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
        {list.map((e) => <Link key={e.id} href={`/admin/elections/${e.id}`} className="card block hover:shadow-md"><p className="font-semibold">{e.title} <span className="badge">{phaseOf(e).toLowerCase()}</span></p><p className="text-sm text-slate-500">{fmtDateTime(e.opensAt)} → {fmtDateTime(e.closesAt)}</p></Link>)}
      </div>
    </>
  );
}
