import Link from "next/link";
import { getGuestTicketOrder } from "@/lib/ticketing";
import { Container } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function GuestTicketAccess({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const token = (await searchParams).token ?? "";
  const order = token.length <= 4000 ? await getGuestTicketOrder(token) : null;
  return <Container className="max-w-3xl">
    <div className="card">
      <h1 className="text-2xl font-bold">Your event tickets</h1>
      {!order ? <><p className="mt-3 text-slate-600">This ticket link is invalid or has expired. Please use the latest ticket access email or contact the Student Council.</p><Link className="btn mt-5" href="/events">Browse events</Link></> : <>
        <h2 className="mt-3 text-xl font-semibold">{order.event.title}</h2>
        <p className="text-sm text-slate-600">{order.category.type === "SINGLE" ? "Single" : "Couple"} · {order.quantity} ticket(s) · MK {Number(order.total).toLocaleString("en-MW")}</p>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">{order.tickets.map((ticket) => <div className="rounded-xl border p-4" key={ticket.id}>
          <b>{ticket.admissionCount === 2 ? "Couple admission (2 people)" : "Single admission (1 person)"}</b>
          <p className="mt-2 break-all font-mono text-sm">{ticket.code}</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="mt-3 h-40 w-40" src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(ticket.code)}`} alt="Ticket QR code"/>
          {ticket.scannedAt && <p className="mt-2 text-xs text-slate-500">Used on {ticket.scannedAt.toLocaleString()}</p>}
        </div>)}</div>
        <p className="mt-4 text-xs text-slate-500">Keep this private link safe. It expires after 90 days.</p>
      </>}
    </div>
  </Container>;
}
