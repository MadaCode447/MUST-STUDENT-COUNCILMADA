import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { addEventPhotoAction, cancelEventAction, toggleAttendanceAction } from "@/actions/admin";
import { recordPhysicalTicketSaleAction, saveTicketCategoryAction } from "@/actions/tickets";
import { TicketQrScanner } from "@/components/ticket-qr-scanner";
import { Field, FileField, Flash } from "@/components/ui";
import { fmtDateTime } from "@/lib/utils";

type P = { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string; scanOk?: string; scanError?: string }> };

export default async function AdminEvent({ params, searchParams }: P) {
  const { id } = await params;
  const q = await searchParams;
  await requirePermission("events.manage");
  const e = await db.event.findUnique({ where: { id }, include: { rsvps: { include: { user: true }, orderBy: { createdAt: "asc" } }, photos: true, ticketCategories: { include: { orders: { where: { status: "PAID" }, include: { tickets: true } } } } } });
  if (!e) notFound();
  const active = e.rsvps.filter((r) => r.status !== "CANCELLED");
  return (
    <>
      <Link href="/admin/events" className="text-sm text-must-600">← Events</Link>
      <h1 className="text-2xl font-bold">{e.title}</h1>
      <p className="text-sm text-slate-500">{fmtDateTime(e.startsAt)} · {e.venue}</p>
      <Flash {...q} />
      {q.scanOk && <p className="mt-3 rounded-lg bg-green-50 p-3 text-sm font-semibold text-green-800">{q.scanOk}</p>}
      {q.scanError && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm font-semibold text-red-800">{q.scanError}</p>}


      <section className="card mt-4">
        <h2 className="text-xl font-bold">Ticket management</h2>
        <p className="mt-1 text-sm text-slate-500">Only Single (one person) and Couple (two people) tickets are supported.</p>
        <form action={saveTicketCategoryAction} className="mt-4 grid gap-3 sm:grid-cols-4">
          <input type="hidden" name="eventId" value={id}/>
          <label className="text-sm">Ticket type<select name="type" className="input mt-1"><option value="SINGLE">Single</option><option value="COUPLE">Couple</option></select></label>
          <label className="text-sm">Price (MWK)<input className="input mt-1" type="number" name="price" min="1" required/></label>
          <label className="text-sm">Ticket quantity<input className="input mt-1" type="number" name="quantity" min="1" required/></label>
          <button className="btn self-end">Save ticket option</button>
        </form>
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {e.ticketCategories.map((cat) => <div key={cat.id} className="rounded-lg border border-slate-200 p-3">
            <b>{cat.type === "SINGLE" ? "Single" : "Couple"} · MK {Number(cat.price).toLocaleString("en-MW")}</b>
            <p className="text-sm text-slate-500">{cat.sold} sold / {cat.quantity} total · {cat.orders.reduce((n,o)=>n+o.tickets.length,0)} issued tickets</p>
            <form action={recordPhysicalTicketSaleAction} className="mt-3 grid gap-2">
              <input type="hidden" name="eventId" value={id}/><input type="hidden" name="categoryId" value={cat.id}/>
              <input className="input" name="buyerName" placeholder="Buyer name" required/>
              <input className="input" name="buyerEmail" type="email" placeholder="Buyer email" required/>
              <input className="input" name="quantity" type="number" min="1" max="50" defaultValue="1" required/>
              <button className="btn btn-sm">Record physical sale</button>
            </form>
          </div>)}
        </div>
        <div className="mt-5 border-t pt-4">
          <h3 className="font-semibold">Recent confirmed ticket orders</h3>
          <div className="mt-2 space-y-2">{e.ticketCategories.flatMap((cat) => cat.orders.map((order) => ({ ...order, ticketType: cat.type }))).map((order) => <div key={order.id} className="rounded-lg border p-3 text-sm">
            <p className="font-medium">{order.buyerName} · {order.ticketType === "SINGLE" ? "Single" : "Couple"} · {order.quantity} ticket(s) · MK {Number(order.total).toLocaleString("en-MW")}</p>
            <p className="text-xs text-slate-500">{order.channel} · {order.txRef}</p>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">{order.tickets.map((ticket) => <div key={ticket.id} className="flex items-center gap-3 rounded bg-slate-50 p-2">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className="h-20 w-20" src={\`https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=\${encodeURIComponent(ticket.code)}\`} alt="Ticket QR code"/>
              <div><p className="break-all font-mono text-xs">{ticket.code}</p><p className="text-xs text-slate-500">{ticket.scannedAt ? "USED" : "NOT USED"}</p></div>
            </div>)}</div>
          </div>)}</div>
        </div>
        <div className="mt-5 border-t pt-4">
          <h3 className="font-semibold">Entrance ticket validation</h3>
          <TicketQrScanner eventId={id} />
        </div>
      </section>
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
