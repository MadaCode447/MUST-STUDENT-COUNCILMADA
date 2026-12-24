import "server-only";
import { randomBytes } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { db } from "@/lib/db";

function accessSecret() {
  const value = process.env.AUTH_SECRET;
  if (!value || value.length < 32) throw new Error("AUTH_SECRET must be configured.");
  return new TextEncoder().encode(value);
}

/** A signed, time-limited guest link. The token is not a database credential. */
export async function createGuestTicketAccessUrl(txRef: string, email: string, baseUrl: string) {
  const token = await new SignJWT({ email: email.trim().toLowerCase(), purpose: "guest-ticket-access" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(txRef)
    .setIssuedAt()
    .setExpirationTime("90d")
    .sign(accessSecret());
  return `${baseUrl.replace(/\/$/, "")}/tickets/access?token=${encodeURIComponent(token)}`;
}

export async function getGuestTicketOrder(token: string) {
  try {
    const { payload } = await jwtVerify(token, accessSecret());
    if (payload.purpose !== "guest-ticket-access" || typeof payload.sub !== "string" || typeof payload.email !== "string") return null;
    return db.ticketOrder.findFirst({
      where: { txRef: payload.sub, buyerEmail: { equals: payload.email, mode: "insensitive" }, status: "PAID", userId: null },
      include: { event: true, category: true, tickets: true },
    });
  } catch {
    return null;
  }
}

export async function confirmTicketOrder(txRef: string, providerRef?: string) {
  return db.$transaction(async (tx) => {
    const order = await tx.ticketOrder.findUnique({ where: { txRef }, include: { category: true, tickets: true } });
    if (!order || order.status === "PAID") return order;
    if (order.status !== "PENDING") return order;
    await tx.ticketOrder.update({ where: { id: order.id }, data: { status: "PAID", paidAt: new Date(), providerRef } });
    if (order.tickets.length === 0) {
      await tx.eventTicket.createMany({
        data: Array.from({ length: order.quantity }, () => ({
          orderId: order.id,
          code: randomBytes(18).toString("base64url").toUpperCase(),
          admissionCount: order.category.type === "COUPLE" ? 2 : 1,
        })),
      });
    }
    return tx.ticketOrder.findUnique({ where: { id: order.id }, include: { tickets: true } });
  });
}
