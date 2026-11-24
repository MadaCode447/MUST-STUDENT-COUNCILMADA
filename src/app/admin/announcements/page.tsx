import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { deleteAnnouncementAction, saveAnnouncementAction } from "@/actions/admin";
import { Check, enumOptions, Field, Flash, Select, TextArea } from "@/components/ui";
import { fmtDate } from "@/lib/utils";

const CATS = ["OFFICIAL", "EMERGENCY", "ACADEMIC", "WELFARE", "ACTIVITY", "ACHIEVEMENT", "MEETING"];

export default async function AdminAnnouncements({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const q = await searchParams;
  await requirePermission("announcements.manage");
  const items = await db.announcement.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
  const form = (a?: (typeof items)[number]) => (
    <form action={saveAnnouncementAction} className="mt-3 space-y-3">
      {a && <input type="hidden" name="id" value={a.id} />}
      <Field label="Title" name="title" defaultValue={a?.title} required />
      <Select label="Category" name="category" defaultValue={a?.category} options={enumOptions(CATS)} />
      <TextArea label="Body" name="body" rows={6} defaultValue={a?.body} required />
      <Check name="isPinned" label="Pin to top" defaultChecked={a?.isPinned} />
      <Check name="publish" label={a?.publishedAt ? "Published" : "Publish now (notifies all students)"} defaultChecked={!!a?.publishedAt} />
      <button className="btn">Save</button>
    </form>
  );
  return (
    <>
      <h1 className="text-2xl font-bold">Announcements</h1>
      <Flash {...q} />
      <details className="card mt-4"><summary className="cursor-pointer font-semibold">+ New announcement</summary>{form()}</details>
      <div className="mt-6 space-y-3">
        {items.map((a) => (
          <div key={a.id} className="card"><div className="flex items-start justify-between gap-2"><div><p className="font-semibold">{a.title}</p><p className="text-xs text-slate-500">{a.category.toLowerCase()} · {a.publishedAt ? `published ${fmtDate(a.publishedAt)}` : "draft"}</p></div>
            <form action={deleteAnnouncementAction}><input type="hidden" name="id" value={a.id} /><button className="btn btn-danger btn-sm">Delete</button></form></div>
            <details className="mt-2"><summary className="cursor-pointer text-sm text-must-600">Edit</summary>{form(a)}</details></div>))}
      </div>
    </>
  );
}
