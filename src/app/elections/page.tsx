import Link from "next/link";
import { db } from "@/lib/db";
import { phaseOf } from "@/lib/elections";
import { Container, DemoTag, Empty, PageHeader } from "@/components/ui";
import { fmtDateTime } from "@/lib/utils";

export const metadata = { title: "Elections" };

export default async function Elections() {
  const list = await db.election.findMany({ where: { isPublished: true }, orderBy: { opensAt: "desc" } });
  const label = { UPCOMING: "Opens soon", OPEN: "Voting open", CLOSED: "Closed", DRAFT: "" } as const;
  return (
    <>
      <PageHeader title="Student Elections" sub="Secure, one-student-one-vote online elections. Your choices are private, even from administrators." />
      <Container>
        <Link href="/elections/results" className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-must-200 bg-gradient-to-r from-amber-50 to-white p-5 transition hover:border-must-400 hover:shadow-sm">
          <span><span className="block text-xs font-bold uppercase tracking-[0.16em] text-must-700">Official results</span><span className="mt-1 block text-lg font-bold text-slate-900">View released election results</span><span className="mt-1 block text-sm text-slate-600">See elected candidates, vote counts and turnout.</span></span>
          <span className="rounded-full bg-must-600 px-4 py-2 text-sm font-semibold text-white">View results <i className="fa-solid fa-arrow-right ml-1" aria-hidden="true" /></span>
        </Link>
        <div className="card mb-6 text-sm text-slate-600">
          <h2 className="text-lg font-semibold">Who can vote?</h2>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>Register with your university email and registration number.</li>
            <li>Verify your email via the link we send you.</li>
            <li>Your registration number must match the official student list held by the Council.</li>
            <li>Log in while voting is open and cast your ballot. Each student votes once per position.</li>
          </ol>
        </div>
        <div className="space-y-4">
          {list.length === 0 && <Empty>No elections have been announced.</Empty>}
          {list.map((e) => {
            const ph = phaseOf(e);
            return (
              <Link key={e.id} href={`/elections/${e.id}`} className="card block hover:shadow-md">
                <span className={`badge ${ph === "OPEN" ? "!bg-green-100 !text-green-800" : ""}`}>{label[ph]}</span>
                <h2 className="mt-2 text-xl font-semibold">{e.title}{e.isDemo && <DemoTag />}</h2>
                <p className="text-sm text-slate-500">{fmtDateTime(e.opensAt)} → {fmtDateTime(e.closesAt)}</p>
                {e.resultsPublishedAt && <p className="mt-1 text-sm font-medium text-must-600">Results published</p>}
              </Link>
            );
          })}
        </div>
      </Container>
    </>
  );
}
