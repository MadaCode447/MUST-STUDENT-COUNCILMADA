import Link from "next/link";
import { db } from "@/lib/db";
import { eligibleVoterCount, tally } from "@/lib/elections";
import { Container, DemoTag, Empty, PageHeader } from "@/components/ui";
import { fmtDateTime } from "@/lib/utils";

export const metadata = { title: "Election Results" };

export default async function ElectionResults() {
  const elections = await db.election.findMany({
    where: { isPublished: true, resultsPublishedAt: { not: null } },
    orderBy: { resultsPublishedAt: "desc" },
    include: {
      positions: {
        orderBy: { position: { displayOrder: "asc" } },
        include: {
          position: true,
          candidates: { where: { status: "APPROVED" } },
        },
      },
    },
  });

  const published = await Promise.all(elections.map(async (election) => {
    const [eligible, participants, positions] = await Promise.all([
      eligibleVoterCount(election.id),
      db.voteRecord.groupBy({ by: ["voterId"], where: { electionPosition: { electionId: election.id } } }),
      Promise.all(election.positions.map(async (position) => ({
        position,
        tally: await tally(position.id),
      }))),
    ]);
    return { election, eligible, participants: participants.length, positions };
  }));

  return (
    <>
      <PageHeader
        title="Official Election Results"
        sub="A transparent record of the outcomes of MUST Student Council elections. Only officially released results are displayed here."
      >
        <div className="mt-7 flex flex-wrap items-center gap-3 text-sm">
          <span className="inline-flex items-center gap-2 rounded-full border border-green-200 bg-green-50 px-3 py-1.5 font-semibold text-green-800">
            <span className="h-2 w-2 rounded-full bg-green-600" /> Officially released
          </span>
          <span className="text-neutral-500">Published results are available to everyone.</span>
        </div>
      </PageHeader>
      <Container>
        <div className="mb-8 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-must-700">Election archive</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight">Released results</h2>
          </div>
          <Link href="/elections" className="text-sm font-semibold text-must-700 underline underline-offset-4">View elections</Link>
        </div>

        {published.length === 0 ? (
          <Empty>No election results have been officially released yet. Once the Electoral Commission publishes results, they will appear here.</Empty>
        ) : (
          <div className="space-y-10">
            {published.map(({ election, eligible, participants, positions }) => {
              const turnout = eligible > 0 ? Math.round((participants / eligible) * 100) : 0;
              return (
                <article key={election.id} className="overflow-hidden rounded-3xl border border-black/10 bg-white shadow-sm">
                  <div className="bg-gradient-to-br from-[#fff7e6] via-white to-[#fff0cf] p-6 sm:p-9">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-green-100 px-3 py-1 text-xs font-bold uppercase tracking-wide text-green-800">Results released</span>
                          {election.isDemo && <DemoTag />}
                        </div>
                        <h3 className="mt-4 max-w-3xl text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{election.title}</h3>
                        {election.description && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">{election.description}</p>}
                        <p className="mt-3 text-xs text-slate-500">Voting period: {fmtDateTime(election.opensAt)} – {fmtDateTime(election.closesAt)}</p>
                        <p className="mt-1 text-xs text-slate-500">Officially released: {fmtDateTime(election.resultsPublishedAt!)}</p>
                      </div>
                      <div className="rounded-2xl border border-white/80 bg-white/80 px-5 py-4 text-center shadow-sm">
                        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">Voter turnout</p>
                        <p className="mt-1 text-4xl font-black tabular-nums text-must-700">{turnout}%</p>
                        <p className="mt-1 text-xs text-slate-500">{participants.toLocaleString()} of {eligible.toLocaleString()} eligible students</p>
                      </div>
                    </div>
                    <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                      <div className="rounded-2xl border border-white bg-white/80 p-4">
                        <p className="text-xs text-slate-500">Positions</p>
                        <p className="mt-1 text-2xl font-bold tabular-nums">{positions.length}</p>
                      </div>
                      <div className="rounded-2xl border border-white bg-white/80 p-4">
                        <p className="text-xs text-slate-500">Students who voted</p>
                        <p className="mt-1 text-2xl font-bold tabular-nums">{participants.toLocaleString()}</p>
                      </div>
                      <div className="col-span-2 rounded-2xl border border-white bg-white/80 p-4 sm:col-span-1">
                        <p className="text-xs text-slate-500">Publication status</p>
                        <p className="mt-1 flex items-center gap-2 text-sm font-bold text-green-700"><i className="fa-solid fa-circle-check" aria-hidden="true" /> Official result</p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-7 p-5 sm:p-8">
                    {positions.map(({ position, tally: result }) => {
                      const ranked = [...position.candidates].sort((a, b) => (result.counts.get(b.id) ?? 0) - (result.counts.get(a.id) ?? 0));
                      const highest = ranked.length ? (result.counts.get(ranked[0].id) ?? 0) : 0;
                      const leaders = ranked.filter((candidate) => (result.counts.get(candidate.id) ?? 0) === highest && highest > 0);
                      const winner = leaders.length === 1 ? leaders[0] : null;
                      return (
                        <section key={position.id} className="rounded-2xl border border-slate-200 p-4 sm:p-6">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div>
                              <p className="text-xs font-bold uppercase tracking-[0.16em] text-must-700">Election position</p>
                              <h4 className="mt-1 text-xl font-bold text-slate-950">{position.position.title}</h4>
                              {position.faculty && <p className="mt-1 text-xs text-slate-500">Faculty: {position.faculty}</p>}
                            </div>
                            <div className="rounded-xl bg-slate-50 px-3 py-2 text-right">
                              <p className="text-lg font-bold tabular-nums">{result.cast.toLocaleString()}</p>
                              <p className="text-[11px] uppercase tracking-wide text-slate-500">Valid votes</p>
                            </div>
                          </div>

                          {winner && (
                            <div className="my-5 flex flex-col gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center">
                              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-amber-100 text-2xl text-amber-700"><i className="fa-solid fa-trophy" aria-hidden="true" /></div>
                              <div className="min-w-0 flex-1">
                                <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-amber-800">Elected</p>
                                <p className="mt-0.5 text-lg font-bold text-slate-950">{winner.name}</p>
                              </div>
                              <div className="text-left sm:text-right">
                                <p className="text-2xl font-black tabular-nums text-amber-800">{highest.toLocaleString()}</p>
                                <p className="text-xs text-amber-800">votes received</p>
                              </div>
                            </div>
                          )}
                          {!winner && leaders.length > 1 && (
                            <p className="my-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm font-medium text-amber-900">The leading candidates are tied. No single winner is indicated.</p>
                          )}
                          {!winner && leaders.length === 0 && (
                            <p className="my-4 rounded-xl bg-slate-50 p-3 text-sm text-slate-600">No candidate received a vote for this position.</p>
                          )}

                          <div className="space-y-4">
                            {ranked.map((candidate, index) => {
                              const votes = result.counts.get(candidate.id) ?? 0;
                              const share = result.cast > 0 ? Math.round((votes / result.cast) * 100) : 0;
                              const isLeader = highest > 0 && votes === highest;
                              return (
                                <div key={candidate.id} className="flex gap-3">
                                  <div className="flex w-7 shrink-0 items-start justify-center pt-1 text-sm font-bold text-slate-400">{index + 1}</div>
                                  {candidate.photoUrl ? (
                                    // eslint-disable-next-line @next/next/no-img-element
                                    <img src={candidate.photoUrl} alt={candidate.name} className="h-12 w-12 shrink-0 rounded-full border border-slate-200 object-cover" />
                                  ) : (
                                    <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-slate-100 text-lg font-bold text-slate-500">{candidate.name.trim().charAt(0).toUpperCase()}</div>
                                  )}
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                                      <p className="font-semibold text-slate-900">{candidate.name}{isLeader && <span className="ml-2 text-xs font-bold text-amber-700">LEADING</span>}</p>
                                      <p className="text-sm font-bold tabular-nums text-slate-800">{votes.toLocaleString()} <span className="font-normal text-slate-500">({share}%)</span></p>
                                    </div>
                                    <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-100">
                                      <div className={`h-full rounded-full ${isLeader ? "bg-must-600" : "bg-slate-400"}`} style={{ width: `${share}%` }} />
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                          <div className="mt-5 flex flex-wrap gap-x-5 gap-y-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
                            <span>{result.cast.toLocaleString()} valid votes</span>
                            <span>{result.abstained.toLocaleString()} abstentions</span>
                            <span>{result.turnout.toLocaleString()} ballots submitted for this position</span>
                          </div>
                        </section>
                      );
                    })}
                    {positions.length === 0 && <Empty>No positions were recorded for this election.</Empty>}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </Container>
    </>
  );
}
