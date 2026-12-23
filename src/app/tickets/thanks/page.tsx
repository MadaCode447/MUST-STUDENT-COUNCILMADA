import Link from "next/link";
import { db } from "@/lib/db";
import { Container } from "@/components/ui";

export const dynamic = "force-dynamic";
export default async function TicketThanks({ searchParams }: { searchParams: Promise<{ tx?: string }> }) {
  const tx = (await searchParams).tx ?? "";
  const order = tx ? await db.ticketOrder.findUnique({ where: { txRef: tx }, include: { event: true, category: true, tickets: true } }) : null;
  if (!order) return <Container className="max-w-2xl"><div className="card"><h1 className="text-2xl font-bold">Ticket order not found</h1><Link className="btn mt-4" href="/events">Browse events</Link></div></Container>;
  return <Container className="max-w-2xl"><div className="card">
    <h1 className="text-2xl font-bold">{order.status === "PAID" ? "Your tickets are ready" : order.status === "FAILED" ? "Payment was not completed" : "Payment confirmation pending"}</h1>
    <p className="mt-2 text-slate-600">{order.event.title} · {order.category.type === "SINGLE" ? "Single" : "Couple"} ticket · {order.quantity} ticket(s)</p>
    {order.status === "PAID" ? <div className="mt-5 space-y-4">{order.tickets.map((ticket) => <div key={ticket.id} className="rounded-xl border p-4">
      <div className="flex flex-wrap items-center justify-between gap-3"><b>{ticket.admissionCount === 2 ? "Couple admission (2 people)" : "Single admission (1 person)"}</b><span className="text-xs text-green-700">PAID</span></div>
      <p className="mt-2 break-all font-mono text-sm">{ticket.code}</p>
      {/* QR contains only the random ticket code; it carries no buyer details. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="mt-3 h-40 w-40" src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(ticket.code)}`} alt="Ticket QR code"/>
    </div>)}</div> : <p className="mt-4 text-sm text-slate-600">Your ticket will appear here once PayChangu confirms the payment. Keep this page reference safe and refresh after a short while.</p>}
    <p className="mt-4 text-xs text-slate-500">Order reference: {order.txRef}</p>
    <Link className="btn mt-5" href="/events">Back to events</Link>
  </div></Container>;
}
