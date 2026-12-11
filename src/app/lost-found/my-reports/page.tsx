import Link from "next/link";
import { getUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { redirect } from "next/navigation";
import { reviewLostFoundClaimAction } from "@/actions/lost-found";
import { Container, Empty, Flash, PageHeader } from "@/components/ui";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "My Lost & Found Reports" };
export default async function MyLostFound({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const user = await getUser(); if (!user) redirect("/login");
  const sp = await searchParams;
  const [reports, myClaims] = await Promise.all([db.lostFoundReport.findMany({ where: { reporterId: user.id }, orderBy: { createdAt: "desc" }, include: { claims: { orderBy: { createdAt: "desc" } } } }), db.lostFoundClaim.findMany({ where: { claimantId: user.id }, include: { report: true }, orderBy: { createdAt: "desc" } })]);
  return <>
    <PageHeader title="My reports & claims" sub="Track your submissions and privately review ownership claims made on items you reported." />
    <Container><Flash ok={sp.ok} error={sp.error} />
      <div className="mb-5"><Link href="/lost-found" className="btn btn-ghost btn-sm">← Browse Lost & Found</Link></div>
      <section className="mb-8 space-y-3"><h2 className="text-xl font-semibold">Claims I have submitted ({myClaims.length})</h2>{myClaims.length === 0 ? <p className="text-sm text-slate-500">You have not claimed any found items.</p> : myClaims.map(claim => <div key={claim.id} className="card"><div className="flex flex-wrap justify-between gap-2"><p className="font-semibold">{claim.report.title}</p><span className="badge">{claim.status.toLowerCase()}</span></div><p className="mt-1 text-sm text-slate-500">Submitted {fmtDate(claim.createdAt)} · {claim.report.location}</p><p className="mt-2 text-sm">{claim.proof}</p></div>)}</section>
      <h2 className="mb-3 text-xl font-semibold">Items I have reported ({reports.length})</h2>
      {reports.length === 0 ? <Empty>You have not submitted any Lost & Found reports yet.</Empty> :
        <div className="space-y-5">{reports.map(report => <section key={report.id} className="card space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><span className="badge">{report.type === "LOST" ? "Lost" : "Found"}</span><h2 className="mt-2 text-lg font-semibold">{report.title}</h2><p className="text-xs text-slate-500">Submitted {fmtDate(report.createdAt)} · {report.location}</p></div><span className="badge">{report.status.replace(/_/g," ").toLowerCase()}</span></div>
          {report.claims.length > 0 && <div className="border-t border-black/5 pt-4"><h3 className="font-semibold">Ownership claims ({report.claims.length})</h3>
            {report.claims.map(claim => <div key={claim.id} className="mt-3 rounded-xl border border-black/10 p-3">
              <div className="flex flex-wrap justify-between gap-2"><p className="font-medium">{claim.name}</p><span className="badge">{claim.status.toLowerCase()}</span></div>
              <p className="mt-1 text-sm text-slate-600">Contact: {claim.contact}{claim.studentId ? ` · Student ID: ${claim.studentId}` : ""}</p>
              <p className="mt-2 whitespace-pre-line text-sm">{claim.proof}</p>
              {claim.status === "PENDING" && <div className="mt-3 flex gap-2">
                <form action={reviewLostFoundClaimAction}><input type="hidden" name="claimId" value={claim.id} /><input type="hidden" name="decision" value="ACCEPTED" /><button className="btn btn-sm">Accept claim</button></form>
                <form action={reviewLostFoundClaimAction}><input type="hidden" name="claimId" value={claim.id} /><input type="hidden" name="decision" value="REJECTED" /><button className="btn btn-ghost btn-sm">Reject</button></form>
              </div>}
            </div>)}
          </div>}
          {report.status === "PENDING" && <p className="text-sm text-amber-700">Awaiting Student Council approval before it appears publicly.</p>}
        </section>)}</div>}
    </Container>
  </>;
}
