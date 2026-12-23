import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";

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
