"use server";
import { randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { audit } from "@/lib/audit";
import { getUser, requirePermission } from "@/lib/auth";
import { initiatePayment, paymentsConfigured } from "@/lib/payments";

const code = () => randomBytes(18).toString("base64url").toUpperCase();
const back = (eventId: string, message: string, kind = "error"): never =>
  redirect(`/events/${eventId}?${kind}=${encodeURIComponent(message)}`);

export async function saveTicketCategoryAction(fd: FormData) {
  const actor = await requirePermission("events.manage");
  const eventId = String(fd.get("eventId") ?? "");
  const type = String(fd.get("type") ?? "");
  const price = Number(fd.get("price"));
  const quantity = Number(fd.get("quantity"));
  if (!["SINGLE", "COUPLE"].includes(type) || !Number.isSafeInteger(price) || price < 1 || !Number.isSafeInteger(quantity) || quantity < 1)
    redirect("/admin/events?error=Enter+a+valid+ticket+price+and+quantity.");
  const event = await db.event.findUnique({ where: { id: eventId } });
  if (!event || event.status === "CANCELLED") redirect("/admin/events?error=Event+not+available.");
  const existing = await db.ticketCategory.findUnique({ where: { eventId_type: { eventId, type: type as "SINGLE" | "COUPLE" } } });
  if (existing && quantity < existing.sold) redirect(`/admin/events/${eventId}?error=Quantity+cannot+be+less+than+tickets+already+sold.`);
  await db.ticketCategory.upsert({
    where: { eventId_type: { eventId, type: type as "SINGLE" | "COUPLE" } },
    create: { eventId, type: type as "SINGLE" | "COUPLE", price, quantity },
    update: { price, quantity, active: true },
  });
  await audit(actor.id, "TICKET_CATEGORY_SAVED", "Event", eventId, { type, price, quantity });
  redirect(`/admin/events/${eventId}?ok=Ticket+category+saved.`);
}

const purchaseSchema = z.object({
  eventId: z.string().min(1), categoryId: z.string().min(1),
  quantity: z.coerce.number().int().min(1).max(10),
  buyerName: z.string().trim().min(2).max(100),
  buyerEmail: z.string().trim().email().max(200),
  buyerPhone: z.string().trim().max(30).optional(),
});
export async function buyTicketsAction(fd: FormData) {
  const parsed = purchaseSchema.safeParse(Object.fromEntries(fd));
  if (!parsed.success) redirect("/events?error=Check+your+ticket+details.");
  if (!paymentsConfigured()) back(parsed.data.eventId, "Online ticket payments are not configured yet.");
  const user = await getUser();
  const category = await db.ticketCategory.findUnique({ where: { id: parsed.data.categoryId }, include: { event: true } });
  if (category === null) redirect(`/events/${parsed.data.eventId}?error=${encodeURIComponent("This ticket option is no longer available.")}`);
  if (category.eventId !== parsed.data.eventId || !category.active || category.event.status !== "PUBLISHED" || category.event.endsAt <= new Date())
    back(parsed.data.eventId, "This ticket option is no longer available.");
  const txRef = `MUSTTKT-${Date.now()}-${randomBytes(5).toString("hex").toUpperCase()}`;
  const total = Number(category.price) * parsed.data.quantity;
  try {
    const order = await db.$transaction(async (tx) => {
      const expired = await tx.ticketOrder.findMany({ where: { categoryId: category.id, status: "PENDING", createdAt: { lt: new Date(Date.now() - 15 * 60_000) } }, select: { id: true, quantity: true } });
      for (const stale of expired) {
        const changed = await tx.ticketOrder.updateMany({ where: { id: stale.id, status: "PENDING" }, data: { status: "FAILED" } });
        if (changed.count) await tx.ticketCategory.update({ where: { id: category.id }, data: { sold: { decrement: stale.quantity } } });
      }
      const reserved = await tx.ticketCategory.updateMany({
        where: { id: category.id, active: true, sold: { lte: category.quantity - parsed.data.quantity } },
        data: { sold: { increment: parsed.data.quantity } },
      });
      if (reserved.count !== 1) throw new Error("Not enough tickets remain.");
      return tx.ticketOrder.create({ data: {
        eventId: category.eventId, categoryId: category.id, userId: user?.id,
        buyerName: parsed.data.buyerName, buyerEmail: parsed.data.buyerEmail,
        buyerPhone: parsed.data.buyerPhone || null, quantity: parsed.data.quantity,
        unitPrice: category.price, total, txRef, channel: "ONLINE",
      }});
    });
    let checkoutUrl: string;
    try {
      ({ checkoutUrl } = await initiatePayment({
        txRef, amount: total, email: parsed.data.buyerEmail, name: parsed.data.buyerName,
        title: category.event.title, description: `${category.type} event ticket purchase`,
        returnUrl: `${process.env.APP_URL}/tickets/thanks?tx=${encodeURIComponent(txRef)}`,
      }));
    } catch {
      await db.$transaction([
        db.ticketOrder.update({ where: { id: order.id }, data: { status: "FAILED" } }),
        db.ticketCategory.update({ where: { id: category.id }, data: { sold: { decrement: parsed.data.quantity } } }),
      ]);
      back(parsed.data.eventId, "Payment could not be started. You have not been charged.");
    }
    await audit(user?.id ?? null, "TICKET_PAYMENT_INITIATED", "TicketOrder", order.id);
    redirect(checkoutUrl);
  } catch (error) {
    if (error instanceof Error && error.message === "Not enough tickets remain.") back(parsed.data.eventId, error.message);
    throw error;
  }
}

export async function recordPhysicalTicketSaleAction(fd: FormData) {
  const seller = await requirePermission("events.manage");
  const eventId = String(fd.get("eventId") ?? "");
  const categoryId = String(fd.get("categoryId") ?? "");
  const quantity = Number(fd.get("quantity"));
  const buyerName = String(fd.get("buyerName") ?? "").trim();
  const buyerEmail = String(fd.get("buyerEmail") ?? "").trim().toLowerCase();
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 50 || buyerName.length < 2 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buyerEmail))
    redirect(`/admin/events/${eventId}?error=Enter+valid+buyer+details+and+quantity.`);
  const category = await db.ticketCategory.findUnique({ where: { id: categoryId }, include: { event: true } });
  if (!category || category.eventId !== eventId || !category.active || category.event.status !== "PUBLISHED")
    redirect(`/admin/events/${eventId}?error=Ticket+category+is+unavailable.`);
  const txRef = `MUSTCASH-${Date.now()}-${randomBytes(5).toString("hex").toUpperCase()}`;
  try {
    const order = await db.$transaction(async (tx) => {
      const reserved = await tx.ticketCategory.updateMany({
        where: { id: category.id, active: true, sold: { lte: category.quantity - quantity } },
        data: { sold: { increment: quantity } },
      });
      if (reserved.count !== 1) throw new Error("Not enough tickets remain.");
      const created = await tx.ticketOrder.create({ data: {
        eventId, categoryId, buyerName, buyerEmail, quantity, unitPrice: category.price,
        total: Number(category.price) * quantity, txRef, status: "PAID", channel: "PHYSICAL",
        sellerId: seller.id, paidAt: new Date(),
      }});
      await tx.eventTicket.createMany({ data: Array.from({ length: quantity }, () => ({
        orderId: created.id, code: code(), admissionCount: category.type === "COUPLE" ? 2 : 1,
      })) });
      return created;
    });
    await audit(seller.id, "PHYSICAL_TICKET_SALE_RECORDED", "TicketOrder", order.id, { quantity, category: category.type });
  } catch (error) {
    if (error instanceof Error && error.message === "Not enough tickets remain.") redirect(`/admin/events/${eventId}?error=Not+enough+tickets+remain.`);
    throw error;
  }
  redirect(`/admin/events/${eventId}?ok=Physical+ticket+sale+recorded.`);
}

export async function scanEventTicketAction(fd: FormData) {
  const staff = await requirePermission("events.manage");
  const eventId = String(fd.get("eventId") ?? "");
  const ticketCode = String(fd.get("ticketCode") ?? "").trim().toUpperCase();
  const ticket = await db.eventTicket.findUnique({ where: { code: ticketCode }, include: { order: { include: { event: true, category: true } } } });
  if (!ticket || ticket.order.eventId !== eventId || ticket.order.status !== "PAID")
    redirect(`/admin/events/${eventId}?scanError=Invalid+ticket.`);
  const updated = await db.eventTicket.updateMany({ where: { id: ticket.id, scannedAt: null }, data: { scannedAt: new Date(), scannedById: staff.id } });
  if (!updated.count) redirect(`/admin/events/${eventId}?scanError=Ticket+already+used.`);
  await audit(staff.id, "EVENT_TICKET_SCANNED", "EventTicket", ticket.id);
  redirect(`/admin/events/${eventId}?scanOk=${encodeURIComponent(`Valid ${ticket.order.category.type} ticket — admits ${ticket.admissionCount}.`)}`);
}
