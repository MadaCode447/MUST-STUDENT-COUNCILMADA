import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Container } from "@/components/ui";

export const dynamic = "force-dynamic";
export default async function MyTickets() {
  const user = await requireUser();

  // Claim guest purchases only when the signed-in account uses the exact buyer email.
  // A guest order already linked to another account is never reassigned.
  await db.ticketOrder.updateMany({
    where: {
      status: "PAID",
      userId: null,
      buyerEmail: { equals: user.email, mode: "insensitive" },
    },
    data: { userId: user.id },
  });

  const orders = await db.ticketOrder.findMany({
    where: { status: "PAID", userId: user.id },
    include: { event: true, category: true, tickets: true },
    orderBy: { paidAt: "desc" },
  });
  return <Container className="max-w-4xl">
    <h1 className="text-3xl font-bold">My tickets</h1>
    <p className="mt-1 text-sm text-slate-500">Your confirmed MUST event tickets. Guest purchases made with this account's email are automatically claimed here.</p>
    <div className="mt-5 space-y-4">{orders.map((order) => <section className="card" key={order.id}>
      <h2 className="text-xl font-semibold">{order.event.title}</h2>
      <p className="text-sm text-slate-500">{order.category.type === "SINGLE" ? "Single" : "Couple"} · {order.quantity} ticket(s) · MK {Number(order.total).toLocaleString("en-MW")}</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">{order.tickets.map((ticket) => <div key={ticket.id} className="rounded-lg border p-3">
        <p className="font-medium">{ticket.admissionCount === 2 ? "Couple admission (2)" : "Single admission (1)"}</p>
        <p className="mt-1 break-all font-mono text-xs">{ticket.code}</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img className="mt-2 h-36 w-36" src={`https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(ticket.code)}`} alt="Ticket QR code"/>
        {ticket.scannedAt && <p className="mt-2 text-xs text-slate-500">Used on {ticket.scannedAt.toLocaleString()}</p>}
      </div>)}</div>
    </section>)}</div>
    {orders.length === 0 && <div className="card mt-5 text-slate-500">You have no confirmed tickets yet. <Link className="text-must-700 underline" href="/events">Browse events</Link>.</div>}
  </Container>;
}
