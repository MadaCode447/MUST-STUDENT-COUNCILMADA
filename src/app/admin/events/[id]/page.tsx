import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { addEventPhotoAction, cancelEventAction, toggleAttendanceAction } from "@/actions/admin";
import { Field, FileField, Flash } from "@/components/ui";
import { fmtDateTime } from "@/lib/utils";

type P = { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> };

export default async function AdminEvent({ params, searchParams }: P) {
  const { id } = await params;
  const q = await searchParams;
  await requirePermission("events.manage");
  const e = await db.event.findUnique({ where: { id }, include: { rsvps: { include: { user: true }, orderBy: { createdAt: "asc" } }, photos: true } });
  if (!e) notFound();
  const active = e.rsvps.filter((r) => r.status !== "CANCELLED");
  return (
    <>
      <Link href="/admin/events" className="text-sm text-must-600">← Events</Link>
      <h1 className="text-2xl font-bold">{e.title}</h1>
      <p className="text-sm text-slate-500">{fmtDateTime(e.startsAt)} · {e.venue}</p>
      <Flash {...q} />

      <section className="card mt-4 overflow-x-auto !p-0">
        <div className="flex items-center justify-between p-4"><h2 className="font-semibold">RSVP list ({active.filter((r) => r.status === "CONFIRMED").length} confirmed, {active.filter((r) => r.status === "WAITLIST").length} waitlisted)</h2></div>
        <table className="w-full"><thead><tr><th className="th">Student</th><th className="th">Reg no.</th><th className="th">Status</th><th className="th">Code</th><th className="th">Attended</th></tr></thead><tbody>
          {active.map((r) => (
            <tr key={r.id} className="border-t border-slate-100"><td className="td">{r.user.name}</td><td className="td">{r.user.regNumber}</td><td className="td">{r.status.toLowerCase()}</td><td className="td font-mono text-xs">{r.confirmationCode}</td>
              <td className="td"><form action={toggleAttendanceAction}><input type="hidden" name="rsvpId" value={r.id} /><button className={`btn btn-sm ${r.attended ? "" : "btn-ghost"}`}>{r.attended ? "✓ Present" : "Mark present"}</button></form></td></tr>))}
          {active.length === 0 && <tr><td className="td text-slate-500" colSpan={5}>No registrations yet.</td></tr>}
        </tbody></table>
      </section>

      <section className="card mt-4"><h2 className="font-semibold">Gallery ({e.photos.length} photos)</h2>
        <form action={addEventPhotoAction} className="mt-2 grid gap-3 md:grid-cols-3"><input type="hidden" name="eventId" value={id} /><FileField label="Photo" name="photo" /><Field label="Caption" name="caption" /><div className="self-end"><button className="btn">Add photo</button></div></form></section>

      {e.status !== "CANCELLED" && (
        <section className="card mt-4 border-red-200"><h2 className="font-semibold text-red-700">Cancel event</h2>
          <p className="text-sm text-slate-500">All registered students will be notified.</p>
          <form action={cancelEventAction} className="mt-2 flex gap-2"><input type="hidden" name="id" value={id} /><input name="reason" placeholder="Reason" className="input" required /><button className="btn btn-danger">Cancel event</button></form></section>
      )}
    </>
  );
}
