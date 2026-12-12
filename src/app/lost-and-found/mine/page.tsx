import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { Container, Empty, Flash, PageHeader } from "@/components/ui";
import { StatusBadge } from "@/components/lostfound";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "My reports | Lost & Found" };

const CLAIM_TEXT = { PENDING: "Waiting for review", APPROVED: "Approved", REJECTED: "Not approved" } as const;

export default async function MyReports({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const user = await requireUser();
  const sp = await searchParams;
  const [reports, requests] = await Promise.all([
    db.lostFoundItem.findMany({
      where: { reporterId: user.id }, orderBy: { createdAt: "desc" },
      include: { claims: { where: { status: "PENDING" }, select: { id: true } } },
    }),
    db.lostFoundClaim.findMany({
      where: { claimantId: user.id }, orderBy: { createdAt: "desc" },
      include: { item: { select: { id: true, title: true, kind: true } } },
    }),
  ]);

  return (
    <>
      <PageHeader title="My reports" sub="Items you reported, and requests you sent about other people's items.">
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/lost-and-found/report/lost" className="btn btn-ghost">Report lost item</Link>
          <Link href="/lost-and-found/report/found" className="btn">Report found item</Link>
        </div>
      </PageHeader>
      <Container>
        <Flash ok={sp.ok} error={sp.error} />

        <h2 className="text-xl font-semibold">Items I reported</h2>
        <div className="mt-4 grid gap-3">
          {reports.length === 0 ? <Empty>You have not reported anything yet.</Empty> : reports.map((r) => (
            <Link key={r.id} href={`/lost-and-found/${r.id}`} className="card flex flex-wrap items-center justify-between gap-3 !p-4">
              <div className="min-w-0">
                <p className="truncate font-semibold">{r.title}</p>
                <p className="text-xs text-slate-500">{r.kind === "LOST" ? "Lost" : "Found"} item, reported {fmtDate(r.createdAt)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {r.claims.length > 0 && <span className="badge badge-accent">{r.claims.length} to review</span>}
                {r.moderation !== "APPROVED" && <span className="badge">Hidden</span>}
                <StatusBadge status={r.status} compact />
              </div>
            </Link>
          ))}
        </div>

        <h2 className="mt-12 text-xl font-semibold">Requests I sent</h2>
        <div className="mt-4 grid gap-3">
          {requests.length === 0 ? <Empty>You have not sent any requests.</Empty> : requests.map((c) => (
            <Link key={c.id} href={`/lost-and-found/${c.item.id}`} className="card flex flex-wrap items-center justify-between gap-3 !p-4">
              <div className="min-w-0">
                <p className="truncate font-semibold">{c.item.title}</p>
                <p className="text-xs text-slate-500">Sent {fmtDate(c.createdAt)}</p>
              </div>
              <span className="badge">{CLAIM_TEXT[c.status]}</span>
            </Link>
          ))}
        </div>
      </Container>
    </>
  );
}
