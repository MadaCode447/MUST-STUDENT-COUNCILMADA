import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { addReportInfoAction } from "@/actions/welfare";
import { Container, FileField, Flash, TextArea } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { ConfidentialBadge, StatusBadge, Timeline, UrgentBadge } from "@/components/welfare";
import { CLOSED_REPORT_STATUSES, categoryLabel, hallRoomLabel } from "@/lib/welfare";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "My report | Student Welfare" };

export default async function MyReport({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser();
  // Only the student who sent the report can open it here. Internal notes are never loaded.
  const report = await db.welfareReport.findFirst({
    where: { id, reporterId: user.id },
    include: { updates: { where: { visibleToStudent: true }, orderBy: { createdAt: "asc" } } },
  });
  if (!report) notFound();
  const open = !CLOSED_REPORT_STATUSES.includes(report.status);
  const waitingForYou = report.updates.length > 0 && report.updates[report.updates.length - 1].kind === "INFO_REQUEST";

  return (
    <Container>
      <Link href="/welfare" className="text-sm font-medium text-must-600 hover:underline">Back to my reports</Link>
      <div className="mt-4"><Flash ok={sp.ok} error={sp.error} /></div>

      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge status={report.status} />
        {report.urgent && <UrgentBadge />}
        {report.confidential && <ConfidentialBadge />}
      </div>
      <h1 className="mt-3 text-3xl font-semibold leading-tight sm:text-4xl">{categoryLabel(report.area, report.category)}</h1>
      <p className="mt-1 text-sm text-slate-500">Reference <strong className="text-slate-700">{report.reference}</strong></p>

      {waitingForYou && (
        <p role="status" className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          The Student Council asked for more information. Please reply using the form below.
        </p>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="card !p-6">
          <h2 className="text-lg font-semibold">Your report</h2>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
            <div><dt className="text-slate-500">{report.area === "ON_CAMPUS" ? "Location" : "Area"}</dt><dd className="font-medium">{hallRoomLabel(report)}</dd></div>
            <div><dt className="text-slate-500">Date it occurred</dt><dd className="font-medium">{fmtDate(report.occurredOn)}</dd></div>
            {report.accommodationType && <div><dt className="text-slate-500">Accommodation</dt><dd className="font-medium">{report.accommodationType}</dd></div>}
            <div><dt className="text-slate-500">Sent</dt><dd className="font-medium">{fmtDate(report.createdAt)}</dd></div>
          </dl>
          <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-slate-700">{report.description}</p>
          {report.evidenceUrl && <a href={report.evidenceUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-sm font-medium text-must-600 hover:underline">View your attachment</a>}
        </section>

        <section>
          <h2 className="text-lg font-semibold">Progress and responses</h2>
          <div className="mt-4"><Timeline updates={report.updates} viewer="student" /></div>
        </section>
      </div>

      {open ? (
        <section className="card mt-10 !p-6" aria-labelledby="add-info">
          <h2 id="add-info" className="text-lg font-semibold">{waitingForYou ? "Reply to the Student Council" : "Add more information"}</h2>
          <form action={addReportInfoAction} className="mt-4 grid gap-4">
            <input type="hidden" name="id" value={report.id} />
            <TextArea label="Your message" name="message" required rows={4} />
            <FileField label="Attach a photo or PDF (optional)" name="evidence" accept="image/jpeg,image/png,image/webp,application/pdf" />
            <div><SubmitButton pendingText="Sending…">Send</SubmitButton></div>
          </form>
        </section>
      ) : (
        <p className="mt-10 text-sm text-slate-500">This report is closed. If the problem continues, please <Link href="/welfare" className="font-medium text-must-600 hover:underline">send a new report</Link>.</p>
      )}
    </Container>
  );
}
