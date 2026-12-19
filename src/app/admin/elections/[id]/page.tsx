import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { eligibleVoterCount, phaseOf, tally } from "@/lib/elections";
import {
  addElectionPositionAction, publishResultsAction, removeCandidateAction, removeElectionPositionAction,
  saveCandidateAction, saveElectionAction, setCandidateStatusAction, verifyResultsAction,
} from "@/actions/admin";
import { Check, Field, FileField, Flash, TextArea } from "@/components/ui";
import { fmtDateTime, toLocalInput } from "@/lib/utils";
import { DeleteElection } from "@/components/DeleteElection";

type P = { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> };

export default async function AdminElection({ params, searchParams }: P) {
  const { id } = await params;
  const q = await searchParams;
  const me = await requirePermission("elections.manage");
  const e = await db.election.findUnique({ where: { id }, include: { positions: { include: { position: true, candidates: true } } } });
  if (!e) notFound();
  const phase = phaseOf(e);
  const frozen = e.isPublished && new Date() >= e.opensAt;
  const allPositions = await db.position.findMany({ where: { isActive: true }, orderBy: { displayOrder: "asc" } });
  const voters = await db.voteRecord.groupBy({ by: ["voterId"], where: { electionPosition: { electionId: id } } });
  const positionTurnout = await Promise.all(e.positions.map(async (p) => ({
    id: p.id,
    eligible: await eligibleVoterCount(p.faculty),
    voted: await db.voteRecord.count({ where: { electionPositionId: p.id } }),
  })));
  // Aggregate tallies visible to commissioners once closed (counts only, never who voted for whom).
  const tallies = phase === "CLOSED" ? await Promise.all(e.positions.map(async (p) => [p.id, await tally(p.id)] as const)) : [];
  const tmap = new Map(tallies);

  return (
    <>
      <Link href="/admin/elections" className="text-sm text-must-600">← Elections</Link>
      <h1 className="text-2xl font-bold">{e.title} <span className="badge">{phase.toLowerCase()}</span></h1>
      <p className="text-sm text-slate-500">{fmtDateTime(e.opensAt)} → {fmtDateTime(e.closesAt)} · {voters.length} distinct students have participated</p>
      <Flash {...q} />
      {frozen && <p className="mt-2 rounded bg-amber-50 p-3 text-sm text-amber-800">Voting has started: dates, positions and candidates are locked to protect the integrity of the election.</p>}

      {!frozen && (
        <details className="card mt-4"><summary className="cursor-pointer font-semibold">Edit election</summary>
          <form action={saveElectionAction} className="mt-3 space-y-3"><input type="hidden" name="id" value={id} />
            <Field label="Title" name="title" defaultValue={e.title} required /><TextArea label="Description" name="description" defaultValue={e.description} rows={3} />
            <div className="grid gap-3 md:grid-cols-2"><Field label="Opens" name="opensAt" type="datetime-local" defaultValue={toLocalInput(e.opensAt)} required /><Field label="Closes" name="closesAt" type="datetime-local" defaultValue={toLocalInput(e.closesAt)} required /></div>
            <Field label="Guidelines PDF link" name="guidelinesUrl" defaultValue={e.guidelinesUrl} /><Check name="isPublished" label="Published" defaultChecked={e.isPublished} /><button className="btn">Save</button></form></details>
      )}

      {!frozen && (
        <form action={addElectionPositionAction} className="card mt-4 flex flex-wrap items-end gap-2"><input type="hidden" name="electionId" value={id} />
          <div><label className="label">Add a position to the ballot</label><select name="positionId" className="input">{allPositions.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}</select></div><button className="btn">Add</button></form>
      )}

      <div className="mt-4 space-y-4">
        {e.positions.map((ep) => {
          const t = tmap.get(ep.id);
          const turnout = positionTurnout.find((item) => item.id === ep.id);
          return (
            <section key={ep.id} className="card">
              <div className="flex items-center justify-between"><h2 className="text-lg font-semibold">{ep.position.title}{ep.faculty && <span className="badge ml-2">{ep.faculty} only</span>}</h2>
                {!frozen && <form action={removeElectionPositionAction}><input type="hidden" name="id" value={ep.id} /><button className="btn btn-danger btn-sm">Remove</button></form>}</div>
              <ul className="mt-2 divide-y divide-slate-100 text-sm">
                {ep.candidates.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 py-2"><span><b>{c.name}</b> <span className="badge">{c.status.toLowerCase()}</span>{t && c.status === "APPROVED" && <span className="ml-2 text-slate-600">{t.counts.get(c.id) ?? 0} votes</span>}</span>
                    {!frozen && <span className="flex gap-1">
                      {c.status !== "APPROVED" && <form action={setCandidateStatusAction}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="status" value="APPROVED" /><button className="btn btn-sm">Approve</button></form>}
                      {c.status !== "REJECTED" && <form action={setCandidateStatusAction}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="status" value="REJECTED" /><button className="btn btn-ghost btn-sm">Reject</button></form>}
                      <form action={removeCandidateAction}><input type="hidden" name="id" value={c.id} /><button className="btn btn-danger btn-sm">Delete</button></form></span>}</li>))}
              </ul>
              {turnout && <p className="mt-1 text-xs text-slate-500">Position turnout: {turnout.voted} of {turnout.eligible} eligible students · {t?.cast ?? 0} votes cast · {t?.abstained ?? 0} abstained</p>}
              {!frozen && <details className="mt-2"><summary className="cursor-pointer text-sm text-must-600">+ Add candidate</summary>
                <form action={saveCandidateAction} className="mt-2 grid gap-3 md:grid-cols-2"><input type="hidden" name="electionPositionId" value={ep.id} />
                  <Field label="Name" name="name" required /><FileField label="Photo" name="photo" /><div className="md:col-span-2"><TextArea label="Manifesto" name="manifesto" rows={4} /></div><div><button className="btn btn-sm">Add</button></div></form></details>}
            </section>);
        })}
      </div>

      {phase === "CLOSED" && (
        <section className="card mt-6">
          <h2 className="text-lg font-semibold">Results</h2>
          <p className="text-sm text-slate-600">Two-person rule: one commissioner verifies the tallies above, a <i>different</i> commissioner publishes them.</p>
          {!e.resultsVerifiedAt && <form action={verifyResultsAction} className="mt-2"><input type="hidden" name="id" value={id} /><button className="btn">I have verified these tallies</button></form>}
          {e.resultsVerifiedAt && !e.resultsPublishedAt && (
            <form action={publishResultsAction} className="mt-2"><input type="hidden" name="id" value={id} />
              <button className="btn btn-gold" disabled={e.resultsVerifiedById === me.id}>Publish results</button>
              {e.resultsVerifiedById === me.id && <span className="ml-2 text-sm text-amber-700">You verified these. A different commissioner must publish.</span>}</form>)}
          {e.resultsPublishedAt && <p className="mt-2 text-green-700">Published {fmtDateTime(e.resultsPublishedAt)}.</p>}
        </section>
      )}
      <DeleteElection id={id} title={e.title} blocked={e.isPublished || e.opensAt <= new Date() || voters.length > 0 || !!e.resultsVerifiedAt || !!e.resultsPublishedAt} />
    </>
  );
}
