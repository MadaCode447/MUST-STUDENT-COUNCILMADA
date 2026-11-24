import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { updateFeedbackAction } from "@/actions/admin";
import { enumOptions, Flash, Select, TextArea } from "@/components/ui";

type P = { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> };

export default async function AdminFeedbackItem({ params, searchParams }: P) {
  const { id } = await params;
  const q = await searchParams;
  const me = await requirePermission("feedback.review");
  const f = await db.feedback.findUnique({ where: { id }, include: { submitter: { select: { name: true, email: true } } } });
  if (!f || (f.confidential && !can(me.role, "feedback.confidential"))) notFound();
  if (f.confidential) await audit(me.id, "CONFIDENTIAL_FEEDBACK_VIEWED", "Feedback", id); // reading confidential items is itself logged
  return (
    <>
      <Link href="/admin/feedback" className="text-sm text-must-600">← All</Link>
      <h1 className="text-2xl font-bold">{f.subject}</h1>
      <p className="text-sm text-slate-500">{f.referenceNo} · {f.type.toLowerCase()} · {f.isAnonymous ? "Anonymous" : `${f.submitter?.name} (${f.submitter?.email})`}</p>
      <Flash {...q} />
      <div className="card mt-4 whitespace-pre-line">{f.body}</div>
      <form action={updateFeedbackAction} className="card mt-4 space-y-3"><input type="hidden" name="id" value={id} />
        <Select label="Status" name="status" defaultValue={f.status} options={enumOptions(["RECEIVED", "UNDER_REVIEW", "RESOLVED", "CLOSED"])} />
        <TextArea label="Public response (shown to the submitter when they track their reference)" name="publicResponse" defaultValue={f.publicResponse} rows={3} />
        <TextArea label="Internal notes (staff only)" name="internalNotes" defaultValue={f.internalNotes} rows={3} />
        <button className="btn">Save</button></form>
    </>
  );
}
