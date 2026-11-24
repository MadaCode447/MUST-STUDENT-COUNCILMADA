"use server";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { notifyUsers } from "@/lib/notify";
import { go, randomCode, fmtDateTime } from "@/lib/utils";

export async function rsvpAction(fd: FormData) {
  const user = await requireUser();
  const eventId = String(fd.get("eventId"));
  const back = `/events/${eventId}`;
  if (!user.emailVerifiedAt) go(back, { error: "Verify your email first." });

  try {
    const result = await db.$transaction(async (tx) => {
      const ev = await tx.event.findUnique({ where: { id: eventId } });
      if (!ev || ev.status !== "PUBLISHED" || ev.endsAt < new Date()) throw new Error("CLOSED");
      const existing = await tx.eventRsvp.findUnique({ where: { eventId_userId: { eventId, userId: user.id } } });
      if (existing && existing.status !== "CANCELLED") throw new Error("EXISTS");
      const taken = await tx.eventRsvp.count({ where: { eventId, status: "CONFIRMED" } });
      const status = ev.capacity != null && taken >= ev.capacity ? "WAITLIST" : "CONFIRMED";
      const data = { status, confirmationCode: `EV-${randomCode(8)}` } as const;
      const rsvp = existing
        ? await tx.eventRsvp.update({ where: { id: existing.id }, data })
        : await tx.eventRsvp.create({ data: { eventId, userId: user.id, ...data } });
      return { ev, rsvp };
    });
    await notifyUsers([user.id], {
      title: result.rsvp.status === "CONFIRMED" ? `RSVP confirmed: ${result.ev.title}` : `On the waitlist: ${result.ev.title}`,
      body: `${result.ev.venue}, ${fmtDateTime(result.ev.startsAt)}. Confirmation code: ${result.rsvp.confirmationCode}`,
      link: `/events/${eventId}`,
    });
    go(back, { ok: result.rsvp.status === "CONFIRMED" ? "You're registered! Check your dashboard for your code." : "Event is full. You're on the waitlist." });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") go(back, { error: "Already registered." });
    const m = (e as Error).message;
    if (m === "CLOSED") go(back, { error: "Registration is closed for this event." });
    if (m === "EXISTS") go(back, { error: "You're already registered." });
    throw e;
  }
}

export async function cancelRsvpAction(fd: FormData) {
  const user = await requireUser();
  const eventId = String(fd.get("eventId"));
  const rsvp = await db.eventRsvp.findUnique({ where: { eventId_userId: { eventId, userId: user.id } }, include: { event: true } });
  if (!rsvp || rsvp.status === "CANCELLED") go(`/events/${eventId}`, { error: "No registration found." });
  const wasConfirmed = rsvp.status === "CONFIRMED";
  await db.eventRsvp.update({ where: { id: rsvp.id }, data: { status: "CANCELLED" } });

  if (wasConfirmed) {
    // Promote the longest-waiting person, if any.
    const next = await db.eventRsvp.findFirst({ where: { eventId, status: "WAITLIST" }, orderBy: { createdAt: "asc" } });
    if (next) {
      await db.eventRsvp.update({ where: { id: next.id }, data: { status: "CONFIRMED" } });
      await notifyUsers([next.userId], {
        title: `A spot opened up: ${rsvp.event.title}`, body: `You're now confirmed. Code: ${next.confirmationCode}`, link: `/events/${eventId}`,
      });
    }
  }
  go(`/events/${eventId}`, { ok: "Your registration was cancelled." });
}
