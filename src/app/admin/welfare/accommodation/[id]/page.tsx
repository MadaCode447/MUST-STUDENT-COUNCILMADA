import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { Field, Flash, Select, TextArea } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { AccStatusBadge, Timeline, UrgentBadge } from "@/components/welfare";
import { addRequestUpdateAction, updateRequestAction } from "@/actions/welfare-admin";
import { ACC_STATUSES, ACC_STATUS_LABEL, HOUSING_DISCLAIMER, REQUEST_TYPE_LABEL } from "@/lib/welfare";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "Accommodation request | Admin" };

export default async function AdminRequest({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requirePermission("welfare.manage");
  const { id } = await params;
  const sp = await searchParams;
  const request = await db.accommodationRequest.findUnique({ where: { id }, include: { updates: { orderBy: { createdAt: "asc" } } } });
  if (!request) notFound();

  const ids = Array.from(new Set([request.studentId, ...request.updates.map((u) => u.authorId), ...(request.decidedById ? [request.decidedById] : [])]));
  const people = await db.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, email: true, phone: true, regNumber: true, faculty: true } });
  const names = Object.fromEntries(people.map((p) => [p.id, p.name]));
  const student = people.find((p) => p.id === request.studentId);

  return (
    <div>
      <Link href="/admin/welfare/accommodation" className="text-sm font-medium text-must-600 hover:underline">Back to requests</Link>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-semibold">{request.reference}</h1>
        <AccStatusBadge status={request.status} />
        {request.urgent && <UrgentBadge />}
      </div>
      <p className="mt-1 max-w-3xl text-sm leading-relaxed text-slate-600">{HOUSING_DISCLAIMER}</p>
      <div className="mt-4"><Flash ok={sp.ok} error={sp.error} /></div>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="grid h-fit gap-6">
          <section className="card !p-6">
            <h2 className="text-lg font-semibold">Request</h2>
            <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
              <div className="col-span-2"><dt className="text-slate-500">Type</dt><dd className="font-medium">{REQUEST_TYPE_LABEL[request.requestType]}</dd></div>
              <div><dt className="text-slate-500">Programme</dt><dd className="font-medium">{request.programme}</dd></div>
              <div><dt className="text-slate-500">Year of study</dt><dd className="font-medium">Year {request.yearOfStudy}</dd></div>
              <div><dt className="text-slate-500">Currently</dt><dd className="font-medium">{request.currentSituation}</dd></div>
              <div><dt className="text-slate-500">Area</dt><dd className="font-medium">{request.location}</dd></div>
              <div><dt className="text-slate-500">Sent</dt><dd className="font-medium">{fmtDate(request.createdAt)}</dd></div>
              {request.decidedAt && <div><dt className="text-slate-500">Decision recorded</dt><dd className="font-medium">{fmtDate(request.decidedAt)}{request.decidedById ? ` by ${names[request.decidedById] ?? "an officer"}` : ""}</dd></div>}
            </dl>
            <p className="mt-4 whitespace-pre-line text-sm leading-relaxed text-slate-700">{request.reason}</p>
            {request.documentUrl && <a href={request.documentUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-block text-sm font-medium text-must-600 hover:underline">View supporting document</a>}
            {request.decisionReason && <p className="mt-4 rounded-xl bg-must-50 p-3 text-sm"><strong>Recorded reason:</strong> {request.decisionReason}</p>}
          </section>

          <section className="card !p-6">
            <h2 className="text-lg font-semibold">Student (private)</h2>
            {student ? (
              <dl className="mt-3 grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                <div><dt className="text-slate-500">Name</dt><dd className="font-medium">{student.name}</dd></div>
                <div><dt className="text-slate-500">Verified student ID</dt><dd className="font-medium">{student.regNumber ?? "None"}</dd></div>
                <div><dt className="text-slate-500">Email</dt><dd className="break-all font-medium">{student.email}</dd></div>
                <div><dt className="text-slate-500">Phone</dt><dd className="font-medium">{student.phone ?? "None"}</dd></div>
              </dl>
            ) : <p className="mt-2 text-sm text-slate-500">This student account no longer exists.</p>}
          </section>

          <section className="card !p-6">
            <h2 className="text-lg font-semibold">History</h2>
            <div className="mt-4"><Timeline updates={request.updates} viewer="staff" names={names} /></div>
          </section>
        </div>

        <div className="grid h-fit gap-6">
          <form action={updateRequestAction} className="card grid gap-3 !p-5">
            <input type="hidden" name="id" value={request.id} />
            <h2 className="text-lg font-semibold">Record a decision</h2>
            <Select label="Status" name="status" defaultValue={request.status} options={ACC_STATUSES.map((s) => [s, ACC_STATUS_LABEL[s]] as [string, string])} />
            <Field label="Waiting list position (if waitlisted)" name="waitlistPosition" defaultValue={request.waitlistPosition ? String(request.waitlistPosition) : ""} />
            <TextArea label="Reason or message to the student" name="reason" rows={4} />
            <p className="text-xs text-slate-500">A reason is required for approved, not approved and waitlisted. The student sees it and is notified.</p>
            <div><SubmitButton pendingText="Saving…">Save decision</SubmitButton></div>
          </form>

          <form action={addRequestUpdateAction} className="card grid gap-3 !p-5">
            <input type="hidden" name="id" value={request.id} />
            <h2 className="text-lg font-semibold">Message or note</h2>
            <Select label="Type" name="kind" options={[["RESPONSE", "Message to the student"], ["INFO_REQUEST", "Ask the student for more information"], ["NOTE", "Internal note (hidden from the student)"]]} />
            <TextArea label="Message" name="message" required rows={4} />
            <div><SubmitButton pendingText="Saving…">Save</SubmitButton></div>
          </form>
        </div>
      </div>
    </div>
  );
}
