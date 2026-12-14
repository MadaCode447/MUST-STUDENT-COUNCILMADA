import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { Field, Flash, Select, TextArea } from "@/components/ui";
import { ClaimReview, StatusBadge } from "@/components/lostfound";
import { SubmitButton } from "@/components/SubmitButton";
import { deleteItemAction, markReturnedAction, moderateItemAction, updateItemAction } from "@/actions/lostfound";
import { CATEGORIES, FOUND_STATUSES, HELD_BY, LOST_STATUSES, STATUS_LABEL } from "@/lib/lostfound";
import { fmtDate, fmtDateTime } from "@/lib/utils";

export const metadata = { title: "Manage report | Lost & Found admin" };

export default async function AdminItem({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  await requirePermission("lostfound.manage");
  const { id } = await params;
  const sp = await searchParams;
  const item = await db.lostFoundItem.findUnique({ where: { id }, include: { claims: { orderBy: { createdAt: "desc" } } } });
  if (!item) notFound();
  const here = `/admin/lost-and-found/${item.id}`;
  const statuses: readonly string[] = item.kind === "LOST" ? LOST_STATUSES : FOUND_STATUSES;

  return (
    <div>
      <Link href="/admin/lost-and-found" className="text-sm font-medium text-must-600 hover:underline">Back to all reports</Link>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <h1 className="text-2xl font-semibold">{item.title}</h1>
        <StatusBadge status={item.status} compact />
        <span className="badge">{item.moderation === "APPROVED" ? "Visible" : item.moderation === "PENDING" ? "Pending" : "Hidden"}</span>
      </div>
      <p className="mt-1 text-sm text-slate-600">
        {item.kind === "LOST" ? "Lost" : "Found"} report from {item.reporterName} ({item.contact}), reported {fmtDateTime(item.createdAt)}. Item date {fmtDate(item.eventDate)}.
        {" "}<Link href={`/lost-and-found/${item.id}`} className="font-medium text-must-600 hover:underline">View public page</Link>
      </p>
      <div className="mt-4"><Flash ok={sp.ok} error={sp.error} /></div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <form action={updateItemAction} className="card grid gap-4 sm:grid-cols-2">
          <input type="hidden" name="id" value={item.id} />
          <h2 className="text-lg font-semibold sm:col-span-2">Edit report</h2>
          <div className="sm:col-span-2"><Field label="Item name" name="title" required defaultValue={item.title} /></div>
          <Select label="Category" name="category" defaultValue={item.category} options={CATEGORIES.map((c) => [c, c] as [string, string])} />
          <Select label="Status" name="status" defaultValue={item.status} options={statuses.map((v) => [v, STATUS_LABEL[v]] as [string, string])} />
          <div className="sm:col-span-2"><TextArea label="Description" name="description" required defaultValue={item.description} /></div>
          <Field label="Location" name="location" required defaultValue={item.location} />
          {item.kind === "FOUND"
            ? <Select label="Item is currently" name="heldBy" defaultValue={item.heldBy ?? "WITH_FINDER"} options={Object.entries(HELD_BY) as [string, string][]} />
            : <div className="hidden sm:block" />}
          {item.imageUrl && (
            <div className="sm:col-span-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.imageUrl} alt={item.title} className="max-h-48 rounded-xl border border-black/5 object-cover" />
              <p className="mt-1 text-xs text-slate-500">If the photo is inappropriate, hide the report instead. Photos cannot be replaced here.</p>
            </div>
          )}
          <div className="sm:col-span-2"><SubmitButton pendingText="Saving…">Save changes</SubmitButton></div>
        </form>

        <div className="grid h-fit gap-6">
          <form action={moderateItemAction} className="card grid gap-3">
            <input type="hidden" name="id" value={item.id} />
            <input type="hidden" name="back" value={here} />
            <h2 className="text-lg font-semibold">Visibility</h2>
            {item.rejectionReason && <p className="text-sm text-slate-600">Current reason: {item.rejectionReason}</p>}
            <input name="reason" maxLength={300} placeholder="Reason shown to the reporter (when hiding)" className="input" aria-label="Reason for hiding" />
            <div className="flex flex-wrap gap-2">
              {item.moderation !== "APPROVED" && <button name="decision" value="APPROVE" className="btn btn-sm">Approve and show</button>}
              {item.moderation !== "REJECTED" && <button name="decision" value="REJECT" className="btn btn-ghost btn-sm">Hide from public</button>}
            </div>
          </form>

          {item.status !== "RETURNED" && (
            <form action={markReturnedAction} className="card grid gap-3">
              <input type="hidden" name="id" value={item.id} />
              <h2 className="text-lg font-semibold">Handover complete?</h2>
              <p className="text-sm text-slate-600">Removes the item from the active listings. The reporter is notified.</p>
              <div><SubmitButton pendingText="Saving…">Mark as returned</SubmitButton></div>
            </form>
          )}

          <form action={deleteItemAction} className="card grid gap-3 border-red-100">
            <input type="hidden" name="id" value={item.id} />
            <h2 className="text-lg font-semibold text-red-800">Delete report</h2>
            <p className="text-sm text-slate-600">Permanently removes the report and its requests. Hiding is usually better because it keeps the audit trail.</p>
            <label className="flex items-center gap-2.5 text-sm text-slate-700">
              <input type="checkbox" name="confirm" className="h-4 w-4 accent-[#c62828]" /> I understand this cannot be undone
            </label>
            <div><button className="btn btn-danger btn-sm">Delete permanently</button></div>
          </form>
        </div>
      </div>

      {item.claims.length > 0
        ? <ClaimReview claims={item.claims} kind={item.kind} />
        : <p className="mt-10 text-sm text-slate-500">No requests have been sent for this item.</p>}
    </div>
  );
}
