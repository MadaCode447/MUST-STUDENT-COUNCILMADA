import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { deleteDocumentAction, saveDocumentAction } from "@/actions/admin";
import { Check, enumOptions, Field, FileField, Flash, Select, TextArea } from "@/components/ui";
import { fmtDate } from "@/lib/utils";

export default async function AdminDocuments({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const q = await searchParams;
  await requirePermission("documents.manage");
  const docs = await db.document.findMany({ orderBy: { publishedAt: "desc" } });
  return (
    <>
      <h1 className="text-2xl font-bold">Documents</h1>
      <Flash {...q} />
      <form action={saveDocumentAction} className="card mt-4 grid gap-3 md:grid-cols-2">
        <Field label="Title" name="title" required />
        <Select label="Category" name="category" options={enumOptions(["CONSTITUTION", "POLICY", "MEETING_SUMMARY", "FINANCIAL_REPORT", "ELECTION_GUIDELINES", "ANNUAL_REPORT", "UNIVERSITY_NOTICE"])} />
        <FileField label="PDF file" name="file" accept="application/pdf" /><Field label="…or link to a PDF" name="fileUrl" />
        <div className="md:col-span-2"><TextArea label="Description" name="description" rows={2} /></div>
        <Check name="isPublic" label="Publicly visible" defaultChecked /><div><button className="btn">Add document</button></div>
      </form>
      <div className="mt-6 space-y-2">{docs.map((d) => (
        <div key={d.id} className="card flex items-center justify-between !p-3 text-sm"><span><b>{d.title}</b> · {d.category.replace(/_/g, " ").toLowerCase()} · {fmtDate(d.publishedAt)} {!d.isPublic && <span className="badge">private</span>}</span>
          <form action={deleteDocumentAction}><input type="hidden" name="id" value={d.id} /><button className="btn btn-danger btn-sm">Delete</button></form></div>))}</div>
    </>
  );
}
