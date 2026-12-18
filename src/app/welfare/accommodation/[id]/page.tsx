import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { addRequestInfoAction } from "@/actions/welfare";
import { Container, FileField, Flash, TextArea } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { AccStatusBadge, Timeline, UrgentBadge } from "@/components/welfare";
import { HOUSING_DISCLAIMER, REQUEST_TYPE_LABEL } from "@/lib/welfare";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "My accommodation request | Student Welfare" };

export default async function MyRequest({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const user = await requireUser();
  const request = await db.accommodationRequest.findFirst({
    where: { id, studentId: user.id },
    include: { updates: { where: { visibleToStudent: true }, orderBy: { createdAt: "asc" } } },
  });
  if (!request) notFound();

  return (
    <Container>
      <Link href="/welfare" className="text-sm font-medium text-must-600 hover:underline">Back to Accommodation &amp; Student Welfare</Link>
      <div className="mt-4"><Flash ok={sp.ok} error={sp.error} /></div>

      <div className="flex flex-wrap items-center gap-2">
        <AccStatusBadge status={request.status} />
        {request.urgent && <UrgentBadge />}
      </div>
      <h1 className="mt-3 text-3xl font-semibold leading-tight sm:text-4xl">On-campus accommodation request</h1>
      <p className="mt-1 text-sm text-slate-500">Reference <strong className="text-slate-700">{request.reference}</strong></p>
      <p className="mt-5 max-w-3xl rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-relaxed text-amber-900">{HOUSING_DISCLAIMER}</p>

      {request.decisionReason && (
        <section className="card mt-6 !p-5">
          <h2 className="text-lg font-semibold">Council decision</h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">{request.decisionReason}</p>
          {request.status === "WAITLISTED" && request.waitlistPosition && <p className="mt-2 text-sm font-medium">Waiting list position: {request.waitlistPosition}</p>}
        </section>
      )}

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <section className="card !p-6">
          <h2 className="text-lg font-semibold">Your request</h2>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 text-sm">
            <div className="col-span-2"><dt className="text-slate-500">Type</dt><dd className="font-medium">{REQUEST_TYPE_LABEL[request.requestType]}</dd></div>
            <div><dt className="text-slate-500">Programme</dt><dd className="font-medium">{request.programme}</dd></div>
            <div><dt className="text-slate-500">Year of study</dt><dd className="font-medium">Year {request.yearOfStudy}</dd></div>
            <div><dt className="text-slate-500">You stay</dt><dd className="font-medium">{request.currentSituation}</dd></div>
            <div><dt className="text-slate-500">Area</dt><dd className="font-medium">{request.location}</dd></div>
            <div><dt className="text-slate-500">Sent</dt><dd className="font-medium">{fmtDate(request.createdAt)}</dd></div>
          </dl>
          <p className="mt-5 whitespace-pre-line text-sm leading-relaxed text-slate-700">{request.reason}</p>
          {request.documentUrl && <a href={request.documentUrl} target="_blank" rel="noopener noreferrer" className="mt-4 inline-block text-sm font-medium text-must-600 hover:underline">View your document</a>}
        </section>

        <section>
          <h2 className="text-lg font-semibold">Progress and messages</h2>
          <div className="mt-4"><Timeline updates={request.updates} viewer="student" /></div>
        </section>
      </div>

      <section className="card mt-10 !p-6" aria-labelledby="add-info">
        <h2 id="add-info" className="text-lg font-semibold">Add information to your request</h2>
        <form action={addRequestInfoAction} className="mt-4 grid gap-4">
          <input type="hidden" name="id" value={request.id} />
          <TextArea label="Your message" name="message" required rows={4} />
          <FileField label="Attach a photo or PDF (optional)" name="evidence" accept="image/jpeg,image/png,image/webp,application/pdf" />
          <div><SubmitButton pendingText="Sending…">Send</SubmitButton></div>
        </form>
      </section>
    </Container>
  );
}
