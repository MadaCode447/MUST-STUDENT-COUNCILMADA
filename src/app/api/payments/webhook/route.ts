import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { verifyPayment, verifyWebhookSignature } from "@/lib/payments";
import { confirmTicketOrder, createGuestTicketAccessUrl } from "@/lib/ticketing";
import { sendMail } from "@/lib/mail";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const raw = await req.text();
  // Header is "Signature" per PayChangu's docs (header lookup is case-insensitive).
  if (!verifyWebhookSignature(raw, req.headers.get("signature"))) return NextResponse.json({ error: "bad signature" }, { status: 401 });

  let body: Record<string, unknown>;
  try { body = JSON.parse(raw) ?? {}; } catch { return NextResponse.json({ error: "bad payload" }, { status: 400 }); }

  // Log field names only (never values) so the first Test Mode payment shows the real payload shape.
  console.info("[paychangu webhook] fields:", Object.keys(body).join(","));

  // PayChangu's docs send `reference`. Accept our own `tx_ref` too, in case it is echoed back.
  const refs = [body.tx_ref, body.reference].filter((x): x is string => typeof x === "string" && x.length > 0);
  if (refs.length === 0) return NextResponse.json({ error: "bad payload" }, { status: 400 });

  const donation = await db.donation.findFirst({
    where: { OR: refs.flatMap((r) => [{ txRef: r }, { providerRef: r }]) },
  });
  if (!donation) {
    const order = await db.ticketOrder.findFirst({ where: { OR: refs.map((r) => ({ txRef: r })) } });
    if (!order || order.status === "PAID" || order.status !== "PENDING") return NextResponse.json({ ok: true });
    const v = await verifyPayment(order.txRef);
    if (v.paid && v.currency === order.currency && v.amount === Number(order.total)) {
      await confirmTicketOrder(order.txRef, v.providerRef);
      await audit(null, "TICKET_ORDER_PAID", "TicketOrder", order.id);
      // Guest buyers receive a private, expiring link to retrieve their tickets later.
      if (!order.userId) {
        const guestUrl = await createGuestTicketAccessUrl(order.txRef, order.buyerEmail, new URL(req.url).origin);
        const category = await db.ticketCategory.findUnique({ where: { id: order.categoryId }, include: { event: true } });
        if (category) {
          const sent = await sendMail(
            order.buyerEmail,
            `Your MUST event ticket — ${category.event.title}`,
            `Hello ${order.buyerName},\n\nYour payment has been confirmed. You can view your ticket(s) and QR code using this private link:\n\n${guestUrl}\n\nThis link expires in 90 days. Keep it private and do not share it.\n\nOrder reference: ${order.txRef}\n\nMUST Student Council`,
          );
          if (!sent) console.error("[ticket email] Guest ticket email could not be sent for order", order.id);
        }
      }
    } else if (!v.paid) {
      await db.$transaction(async (tx) => {
        const changed = await tx.ticketOrder.updateMany({ where: { id: order.id, status: "PENDING" }, data: { status: "FAILED" } });
        if (changed.count) await tx.ticketCategory.update({ where: { id: order.categoryId }, data: { sold: { decrement: order.quantity } } });
      });
    } else {
      await audit(null, "TICKET_PAYMENT_AMOUNT_MISMATCH", "TicketOrder", order.id);
    }
    return NextResponse.json({ ok: true });
  }
  if (donation.status === "CONFIRMED") return NextResponse.json({ ok: true }); // idempotent

  // Never trust the webhook body: ask the gateway directly and compare amount/currency.
  const v = await verifyPayment(donation.txRef);
  if (v.paid && v.currency === donation.currency && v.amount === Number(donation.amount)) {
    await db.donation.update({ where: { id: donation.id }, data: { status: "CONFIRMED", confirmedAt: new Date(), providerRef: v.providerRef } });
    await audit(null, "DONATION_CONFIRMED", "Donation", donation.id);
  } else if (!v.paid) {
    await db.donation.update({ where: { id: donation.id }, data: { status: "FAILED" } });
  } else {
    await audit(null, "DONATION_AMOUNT_MISMATCH", "Donation", donation.id);
  }
  return NextResponse.json({ ok: true });
}

// PayChangu sends the donor's browser back to callback_url after paying (a GET with ?tx_ref=...).
// That address only accepts the server POST, so forward the browser to the thanks page instead.
// The page reads the status from our database, never from this URL.
export async function GET(req: Request) {
  const url = new URL(req.url);
  const tx = url.searchParams.get("tx_ref") ?? url.searchParams.get("reference") ?? url.searchParams.get("tx") ?? "";
  const ticketOrder = tx ? await db.ticketOrder.findUnique({ where: { txRef: tx }, select: { id: true } }) : null;
  const dest = new URL(ticketOrder ? "/tickets/thanks" : "/fundraising/thanks", url.origin);
  if (tx) dest.searchParams.set("tx", tx);
  return NextResponse.redirect(dest, 303);
}
