import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { deleteEventAction, saveEventAction } from "@/actions/admin";
import { Field, FileField, Flash, Select, TextArea } from "@/components/ui";
import { fmtDateTime, toLocalInput } from "@/lib/utils";

export default async function AdminEvents({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const q = await searchParams;
  await requirePermission("events.manage");
  const events = await db.event.findMany({ orderBy: { startsAt: "desc" }, include: { _count: { select: { rsvps: { where: { status: "CONFIRMED" } } } } } });
  const form = (e?: (typeof events)[number]) => (
    <form action={saveEventAction} className="mt-3 grid gap-3 md:grid-cols-2">
      {e && <input type="hidden" name="id" value={e.id} />}
      <Field label="Title" name="title" defaultValue={e?.title} required /><Field label="Organiser" name="organizer" defaultValue={e?.organizer} required />
      <Field label="Venue" name="venue" defaultValue={e?.venue} required /><Field label="Capacity (blank = unlimited)" name="capacity" type="number" defaultValue={e?.capacity} />
      <Field label="Starts (Malawi time)" name="startsAt" type="datetime-local" defaultValue={e && toLocalInput(e.startsAt)} required />
      <Field label="Ends" name="endsAt" type="datetime-local" defaultValue={e && toLocalInput(e.endsAt)} required />
      <div className="md:col-span-2"><TextArea label="Description" name="description" defaultValue={e?.description} required /></div>
      <FileField label="Poster image" name="poster" />
      <Select label="Status" name="status" defaultValue={e?.status ?? "DRAFT"} options={[["DRAFT", "Draft (hidden)"], ["PUBLISHED", "Published"]]} />
      <div><button className="btn">{e ? "Save" : "Create event"}</button></div>
    </form>
  );
  return (
    <>
      <h1 className="text-2xl font-bold">Events</h1>
      <Flash {...q} />
      <details className="card mt-4"><summary className="cursor-pointer font-semibold">+ Create event</summary>{form()}</details>
      <div className="mt-6 space-y-3">
        {events.map((e) => (
          <div key={e.id} className="card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><Link href={`/admin/events/${e.id}`} className="text-lg font-semibold text-must-700 hover:underline">{e.title}</Link>
                <p className="text-sm text-slate-500">{fmtDateTime(e.startsAt)} · {e.venue} · {e._count.rsvps}{e.capacity ? `/${e.capacity}` : ""} registered</p></div>
              <span className="badge">{e.status.toLowerCase()}</span></div>
            {e.status !== "CANCELLED" && <details className="mt-2"><summary className="cursor-pointer text-sm text-must-600">Edit</summary>{form(e)}</details>}
            {(e.endsAt < new Date() || e.status === "CANCELLED") && (
              <details className="mt-3 border-t border-slate-100 pt-3">
                <summary className="cursor-pointer text-sm font-medium text-red-700">Delete past event</summary>
                <p className="mt-2 text-xs text-slate-500">This permanently removes the event and its photos. Events with student registrations are protected and cannot be deleted.</p>
                <form action={deleteEventAction} className="mt-2">
                  <input type="hidden" name="id" value={e.id} />
                  <button className="btn btn-danger btn-sm">Confirm delete event</button>
                </form>
              </details>
            )}
          </div>))}
      </div>
    </>
  );
}
