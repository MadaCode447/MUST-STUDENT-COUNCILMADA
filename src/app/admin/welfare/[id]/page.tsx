import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { Flash, Select, TextArea } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { ConfidentialBadge, StatusBadge, Timeline, UrgentBadge } from "@/components/welfare";
import { addReportNoteAction, assignReportAction, updateReportStatusAction } from "@/actions/welfare-admin";
import { STATUS_LABEL, WELFARE_STATUSES, categoryLabel, hallRoomLabel } from "@/lib/welfare";
import { fmtDate, go } from "@/lib/utils";

export const metadata = { title: "Welfare report | Admin" };

export default async function AdminWelfareReport({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const user = await requirePermission("welfare.manage");
  const { id } = await params;
  const sp = await searchParams;
  const report = await db.welfareReport.findUnique({ where: { id }, include: { updates: { orderBy: { createdAt: "asc" } } } });
  if (!report) notFound();
  if (report.confidential && !can(user.role, "welfare.confidential")) go("/admin/welfare", { error: "That report is confidential and you are not cleared to handle it." });

  const officers = await db.user.findMany({ where: { isActive: true, role: { in: ["WELFARE_OFFICER", "SUPER_ADMIN"] } }, select: { id: true, name: true }, orderBy: { name: "asc" } });
  const ids = Array.from(new Set([report.reporterId, ...report.updates.map((u) => u.authorId)]));
  const people = await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, email: true, phone: true, regNumber: true, programme: true, yearOfStudy: true } });
  const names = Object.fromEntries(people.map((p) => [p.id, p.name]));
  const student = people.find((p) => p.id === report.reporterId);

  return (
    <div>
      <Link href="/admin/welfare" className="text-sm font-medium text-must-600 hover:underline">Back to all reports</Link>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-semibold">{report.reference}</h1>
        <StatusBadge status={report.status} />
        {report.urgent && <UrgentBadge />}
        {report.confidential && <ConfidentialBadge />}
      </div>
      <p className="mt-1 text-sm text-slate-600">{categoryLabel(report.area, report.category)}, {hallRoomLabel(report)}</p>
      <div className="mt-4"><Flash ok={sp.ok} error={sp.error} /></div>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="grid h-fit gap-6">
          <section className="card !p-6">
            <h2 className="text-lg font-semibold">Report</h2>
            <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div><dt className="text-slate-500">Where</dt><dd className="font-medium">{hallRoomLabel(report)}</dd></div>
              <div><dt className="text-slate-500">Date it occurred</dt><dd className="font-medium">{fmtDate(report.occurredOn)}</dd></div>
              {report.accommodationType && <div><dt className="text-slate-500">Accommodation</dt><dd className="font-medium">{report.accommodationType}</dd></div>}
              <div><dt className="text-slate-500">Submitted</dt><dd className="font-medium">{fmtDate(report.createdAt)}</dd></div>
            </dl>
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-700">{report.description}</p>
            {report.evidenceUrl && <a href={report.evidenceUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-medium text-must-600 hover:underline">View attachment</a>}
          </section>

          <section className="card !p-6">
            <h2 className="text-lg font-semibold">Student (private)</h2>
            {student ? (
              <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                <div><dt className="text-slate-500">Name</dt><dd className="font-medium">{student.name}</dd></div>
                <div><dt className="text-slate-500">Registration number</dt><dd className="font-medium">{student.regNumber ?? "None"}</dd></div>
                <div><dt className="text-slate-500">Email</dt><dd className="break-all font-medium">{student.email}</dd></div>
                <div><dt className="text-slate-500">Phone</dt><dd className="font-medium">{student.phone ?? "None"}</dd></div>
                <div className="col-span-2"><dt className="text-slate-500">Programme</dt><dd className="font-medium">{student.programme ?? "None"}{student.yearOfStudy ? `, year ${student.yearOfStudy}` : ""}</dd></div>
              </dl>
            ) : <p className="mt-2 text-sm text-slate-500">This student account no longer exists.</p>}
          </section>

          <section className="card !p-6">
            <h2 className="text-lg font-semibold">History</h2>
            <div className="mt-4"><Timeline updates={report.updates} viewer="staff" names={names} /></div>
          </section>
        </div>

        <div className="grid h-fit gap-6">
          <form action={updateReportStatusAction} className="card grid gap-3 !p-5">
            <input type="hidden" name="id" value={report.id} />
            <h2 className="text-lg font-semibold">Change status</h2>
            <Select label="Status" name="status" defaultValue={report.status} options={WELFARE_STATUSES.map((s) => [s, STATUS_LABEL[s]] as [string, string])} />
            <TextArea label="Message to the student (optional)" name="note" rows={3} />
            <p className="text-xs text-slate-500">The student is notified and sees this message.</p>
            <div><SubmitButton pendingText="Saving…">Update status</SubmitButton></div>
          </form>

          <form action={addReportNoteAction} className="card grid gap-3 !p-5">
            <input type="hidden" name="id" value={report.id} />
            <h2 className="text-lg font-semibold">Respond or add a note</h2>
            <Select label="Type" name="kind" options={[["RESPONSE", "Response (the student sees it)"], ["INFO_REQUEST", "Ask the student for more information"], ["NOTE", "Internal note (hidden from the student)"]]} />
            <TextArea label="Message" name="message" required rows={4} />
            <div><SubmitButton pendingText="Saving…">Save</SubmitButton></div>
          </form>

          <form action={assignReportAction} className="card grid gap-3 !p-5">
            <input type="hidden" name="id" value={report.id} />
            <h2 className="text-lg font-semibold">Assign to a welfare officer</h2>
            <Select label="Officer" name="assigneeId" defaultValue={report.assignedToId ?? ""} options={[["", "Unassigned"], ...officers.map((o) => [o.id, o.name] as [string, string])]} />
            <div><SubmitButton pendingText="Saving…">Assign</SubmitButton></div>
          </form>
        </div>
      </div>
    </div>
  );
}
