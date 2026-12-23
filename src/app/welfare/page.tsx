import Link from "next/link";
import { db } from "@/lib/db";
import { getUser } from "@/lib/auth";
import { Container, Empty, Flash, PageHeader } from "@/components/ui";
import { AccStatusBadge, ConfidentialBadge, StatusBadge, UrgentBadge } from "@/components/welfare";
import { categoryLabel, hallRoomLabel } from "@/lib/welfare";
import { fmtDate } from "@/lib/utils";
import { Icon } from "@/components/Icon";

export const metadata = { title: "Accommodation & Student Welfare" };

export default async function WelfareHub({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const sp = await searchParams;
  const user = await getUser();
  // Students only ever see their own records: every query below is filtered by the signed-in user's id
  const [reports, requests] = user
    ? await Promise.all([
        db.welfareReport.findMany({ where: { reporterId: user.id }, orderBy: { createdAt: "desc" }, take: 50 }),
        db.accommodationRequest.findMany({ where: { studentId: user.id }, orderBy: { createdAt: "desc" }, take: 20 }),
      ])
    : [[], []];

  return (
    <>
      <PageHeader title="Accommodation & Student Welfare" sub="Report problems where you live, get help off campus, or ask the Council to support your request for a place in the halls.">
        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <Link href="/hostels" className="card hoverable !p-5"><Icon name="building" className="mb-3 text-2xl text-must-600" />
            <p className="text-lg font-semibold">Hostel Assessment &amp; Guide</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">Browse hostels used by MUST students, including SRC inspections and student feedback.</p>
          </Link>
          <Link href="/welfare/report/on-campus" className="card hoverable !p-5"><Icon name="bed" className="mb-3 text-2xl text-must-600" />
            <p className="text-lg font-semibold">Report an Accommodation Problem</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">Something wrong in your hall or room? Choose your hall and room and tell us what happened.</p>
          </Link>
          <Link href="/welfare/report/off-campus" className="card hoverable !p-5"><Icon name="house" className="mb-3 text-2xl text-must-600" />
            <p className="text-lg font-semibold">Report an Off-Campus Welfare Issue</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">Rent, landlords, safety or utilities where you stay outside campus. No hall or room needed.</p>
          </Link>
          <Link href="/welfare/accommodation/request" className="card hoverable !p-5"><Icon name="clipboard" className="mb-3 text-2xl text-must-600" />
            <p className="text-lg font-semibold">Request On-Campus Accommodation</p>
            <p className="mt-1 text-sm leading-relaxed text-slate-600">Join the waiting list for a place in the halls. The housing office makes the final decision.</p>
          </Link>
        </div>
      </PageHeader>

      <Container>
        <Flash ok={sp.ok} error={sp.error} />

        {!user ? (
          <Empty>
            <Link href="/login" className="font-semibold text-must-600 hover:underline">Log in</Link> with your student account to send a report and follow its progress.
            Your reports are private and only you and authorised Council welfare officers can see them.
          </Empty>
        ) : (
          <>
            <h2 className="text-xl font-semibold">My reports</h2>
            <div className="mt-4 grid gap-3">
              {reports.length === 0 ? <Empty>You have not sent any reports.</Empty> : reports.map((r) => (
                <Link key={r.id} href={`/welfare/reports/${r.id}`} className="card hoverable flex flex-wrap items-center justify-between gap-3 !p-4">
                  <div className="min-w-0">
                    <p className="font-semibold">{categoryLabel(r.area, r.category)}</p>
                    <p className="text-xs text-slate-500">{r.reference}, {hallRoomLabel(r)}, sent {fmtDate(r.createdAt)}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {r.urgent && <UrgentBadge />}
                    {r.confidential && <ConfidentialBadge />}
                    <StatusBadge status={r.status} />
                  </div>
                </Link>
              ))}
            </div>

            <h2 className="mt-12 text-xl font-semibold">My accommodation requests</h2>
            <div className="mt-4 grid gap-3">
              {requests.length === 0 ? <Empty>You have not requested on-campus accommodation.</Empty> : requests.map((q) => (
                <Link key={q.id} href={`/welfare/accommodation/${q.id}`} className="card hoverable flex flex-wrap items-center justify-between gap-3 !p-4">
                  <div className="min-w-0">
                    <p className="font-semibold">On-campus accommodation request</p>
                    <p className="text-xs text-slate-500">{q.reference}, sent {fmtDate(q.createdAt)}{q.status === "WAITLISTED" && q.waitlistPosition ? `, waiting list position ${q.waitlistPosition}` : ""}</p>
                  </div>
                  <AccStatusBadge status={q.status} />
                </Link>
              ))}
            </div>
          </>
        )}
      </Container>
    </>
  );
}
