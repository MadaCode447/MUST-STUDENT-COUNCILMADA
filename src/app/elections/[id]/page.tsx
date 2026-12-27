import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { phaseOf, tally } from "@/lib/elections";
import { castVoteAction } from "@/actions/vote";
import { Container, Flash, PageHeader, Progress } from "@/components/ui";
import { fmtDateTime } from "@/lib/utils";
import { Icon } from "@/components/Icon";

type P = { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> };

export default async function ElectionPage({ params, searchParams }: P) {
  const { id } = await params;
  const q = await searchParams;
  const e = await db.election.findUnique({
    where: { id },
    include: { positions: { include: { position: true, candidates: { where: { status: "APPROVED" }, orderBy: { name: "asc" } } }, orderBy: { position: { displayOrder: "asc" } } } },
  });
  if (!e || !e.isPublished) notFound();
  const user = await getUser();
  const rosterEntry = user?.regNumber && e.semesterId
    ? await db.studentSemesterStudent.findUnique({
        where: { semesterId_regNumber: { semesterId: e.semesterId, regNumber: user.regNumber.trim().toUpperCase() } },
      })
    : null;
  const normalise = (value: string) => value.trim().replace(/\s+/g, " ").toLocaleLowerCase();
  const verifiedOfficialEmail = !!user?.regNumber &&
    user.email === `${user.regNumber.trim().toLowerCase()}@must.ac.mw` &&
    !!user.emailVerifiedAt && user.isActive;
  const verifiedForElection = !!user && !!e.semesterId && verifiedOfficialEmail &&
    !!rosterEntry?.programme &&
    normalise(user.name) === normalise(rosterEntry.fullName) &&
    normalise(user.programme ?? "") === normalise(rosterEntry.programme);
  const voterFaculty = rosterEntry?.faculty ?? null;
  const phase = phaseOf(e);

  const mine = user ? await db.voteRecord.findMany({ where: { voterId: user.id, electionPosition: { electionId: id } }, select: { electionPositionId: true } }) : [];
  const votedSet = new Set(mine.map((m) => m.electionPositionId));
  const eligiblePositions = e.positions.filter((p) => !p.faculty || p.faculty === voterFaculty);
  const hasVoted = eligiblePositions.length > 0 && eligiblePositions.every((p) => votedSet.has(p.id));

  // Aggregate progress (turnout only, never candidate counts while voting is open).
  const turnoutRows = await db.voteRecord.groupBy({ by: ["voterId"], where: { electionPosition: { electionId: id } } });
  const showResults = !!e.resultsPublishedAt;
  const results = showResults ? await Promise.all(e.positions.map(async (p) => ({ p, t: await tally(p.id) }))) : [];

  return (
    <>
      <PageHeader title={e.title} sub={e.description}>
        <p className="mt-3 text-sm text-neutral-500">Opens {fmtDateTime(e.opensAt)} · Closes {fmtDateTime(e.closesAt)}</p>
      </PageHeader>
      <Container>
        <Flash {...q} />
        {e.guidelinesUrl && <p className="mb-4 text-sm"><a href={e.guidelinesUrl} className="text-must-600 underline">Read the election guidelines (PDF)</a></p>}

        <div className="card mb-6">
          <h2 className="text-lg font-semibold">Participation</h2>
          <p className="text-sm text-slate-500">{turnoutRows.length} verified students have participated. Position-specific eligibility may differ by faculty.</p>
        </div>

        {showResults ? (
          <section>
            <h2 className="mb-4 text-2xl font-bold">Verified results</h2>
            <div className="space-y-4">
              {results.map(({ p, t }) => (
                <div key={p.id} className="card">
                  <h3 className="font-semibold">{p.position.title}</h3>
                  <ul className="mt-2 space-y-2">
                    {[...p.candidates].sort((a, b) => (t.counts.get(b.id) ?? 0) - (t.counts.get(a.id) ?? 0)).map((c, i) => {
                      const n = t.counts.get(c.id) ?? 0;
                      return (
                        <li key={c.id}>
                          <div className="flex items-center justify-between gap-3 text-sm"><span className="flex min-w-0 items-center gap-3">{i === 0 && n > 0 && <Icon name="trophy" className="shrink-0 text-3xl text-amber-500 drop-shadow-sm sm:text-4xl" aria-label="Winner" title="Winner" />}<span className={i === 0 && n > 0 ? "font-bold text-amber-800" : ""}>{c.name}</span></span><span className="shrink-0">{n} vote{n === 1 ? "" : "s"}</span></div>
                          <Progress value={n} max={t.cast} />
                        </li>
                      );
                    })}
                  </ul>
                  <p className="mt-2 text-xs text-slate-500">{t.cast} votes cast · {t.abstained} abstained</p>
                </div>
              ))}
            </div>
          </section>
        ) : phase === "OPEN" ? (
          !user ? <div className="card">Please <Link href="/login" className="text-must-600 underline">log in</Link> to vote.</div>
          : !verifiedForElection ? <div className="card border-amber-300 bg-amber-50 text-sm">{!e.semesterId ? "This election has no semester roster snapshot and cannot accept votes. Contact the Electoral Commission." : <>Your account is not yet eligible to vote. You need a verified MUST email and a registration number included in this election's semester roster snapshot. Check your <Link className="underline" href="/dashboard">dashboard</Link>.</>}</div>
          : hasVoted ? <div className="card flex items-center gap-3 border-green-300 bg-green-50"><Icon name="check-circle" className="shrink-0 text-2xl text-green-600" /><span>You have voted in this election. Results will be published after verification.</span></div>
          : eligiblePositions.length === 0 ? <div className="card">No positions on this ballot are open to your faculty.</div>
          : (
            <form action={castVoteAction} className="space-y-4">
              <input type="hidden" name="electionId" value={id} />
              {eligiblePositions.map((p) => (
                <fieldset key={p.id} className="card">
                  <legend className="px-1 text-lg font-semibold">{p.position.title}</legend>
                  <div className="mt-2 grid gap-3 md:grid-cols-2">
                    {p.candidates.map((c) => (
                      <label key={c.id} className="flex cursor-pointer gap-3 rounded-lg border border-slate-200 p-3 has-[:checked]:border-must-600 has-[:checked]:bg-must-50">
                        <input type="radio" name={`pos_${p.id}`} value={c.id} className="mt-1" />
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {c.photoUrl && <img src={c.photoUrl} alt="" className="h-14 w-14 rounded-full object-cover" />}
                        <span className="text-sm"><b>{c.name}</b>{c.manifesto && <details><summary className="cursor-pointer text-must-600">Manifesto</summary><span className="whitespace-pre-line text-slate-600">{c.manifesto}</span></details>}</span>
                      </label>
                    ))}
                    <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-dashed border-slate-300 p-3 text-sm has-[:checked]:bg-slate-100">
                      <input type="radio" name={`pos_${p.id}`} value="ABSTAIN" defaultChecked /> Abstain
                    </label>
                  </div>
                </fieldset>
              ))}
              <label className="flex items-start gap-2 text-sm"><input type="checkbox" name="confirm" className="mt-1" required /> I understand my vote is final and cannot be changed.</label>
              <button className="btn btn-gold">Submit my vote</button>
            </form>
          )
        ) : (
          <>
            <div className="card mb-4 text-sm">{phase === "UPCOMING" ? "Voting has not opened yet. Candidates are listed below." : "Voting has closed. Results will be published after verification by the electoral commissioners."}</div>
            <div className="space-y-4">
              {e.positions.map((p) => (
                <div key={p.id} className="card"><h3 className="font-semibold">{p.position.title}</h3>
                  <div className="mt-2 grid gap-3 md:grid-cols-2">{p.candidates.length === 0 && <p className="text-sm text-slate-500">No approved candidates yet.</p>}
                    {p.candidates.map((c) => <div key={c.id} className="text-sm"><b>{c.name}</b><p className="whitespace-pre-line text-slate-600">{c.manifesto}</p></div>)}</div></div>
              ))}
            </div>
          </>
        )}
      </Container>
    </>
  );
}
