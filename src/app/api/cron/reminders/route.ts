import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { notifyAll, notifyUsers } from "@/lib/notify";
import { fmtDateTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

/** Hit hourly by a scheduler (vercel.json cron or any external cron) with `Authorization: Bearer $CRON_SECRET`. */
export async function GET(req: Request) {
  if (!process.env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${process.env.CRON_SECRET}`)
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const now = new Date();
  const in24h = new Date(now.getTime() + 24 * 3600_000);
  let sent = 0;

  // Event reminders: published events starting within 24h
  const events = await db.event.findMany({ where: { status: "PUBLISHED", reminderSentAt: null, startsAt: { gt: now, lte: in24h } } });
  for (const ev of events) {
    const rsvps = await db.eventRsvp.findMany({ where: { eventId: ev.id, status: "CONFIRMED" }, select: { userId: true } });
    await notifyUsers(rsvps.map((r) => r.userId), {
      title: `Reminder: ${ev.title}`, body: `Starts ${fmtDateTime(ev.startsAt)} at ${ev.venue}.`, link: `/events/${ev.id}`,
    });
    await db.event.update({ where: { id: ev.id }, data: { reminderSentAt: now } });
    sent++;
  }

  // Election opening notice + closing reminder
  const opened = await db.election.findMany({ where: { isPublished: true, openingNotifiedAt: null, opensAt: { lte: now }, closesAt: { gt: now } } });
  for (const e of opened) {
    await notifyAll({ title: `Voting is open: ${e.title}`, body: `Closes ${fmtDateTime(e.closesAt)}.`, link: `/elections/${e.id}` });
    await db.election.update({ where: { id: e.id }, data: { openingNotifiedAt: now } });
    sent++;
  }
  const closing = await db.election.findMany({ where: { isPublished: true, closingReminderSentAt: null, opensAt: { lte: now }, closesAt: { gt: now, lte: in24h } } });
  for (const e of closing) {
    await notifyAll({ title: `Voting closes soon: ${e.title}`, body: `Closes ${fmtDateTime(e.closesAt)}. Make your voice heard.`, link: `/elections/${e.id}` });
    await db.election.update({ where: { id: e.id }, data: { closingReminderSentAt: now } });
    sent++;
  }

  // Hostel inspection renewal reminders: notify authorised staff once, 30 days before expiry.
  const in30d = new Date(now.getTime() + 30 * 24 * 3600_000);
  const expiringInspections = await db.hostelInspection.findMany({
    where: { status: "APPROVED", renewalNotifiedAt: null, validUntil: { gt: now, lte: in30d } },
    include: { hostel: { select: { id: true, name: true } } },
  });
  const hostelStaff = await db.user.findMany({
    where: { isActive: true, OR: [{ role: "SUPER_ADMIN" }, { permissions: { has: "hostel.review" } }, { permissions: { has: "hostel.inspect" } }] },
    select: { id: true },
  });
  for (const inspection of expiringInspections) {
    await notifyUsers(hostelStaff.map((person) => person.id), {
      title: `Hostel inspection renewal due: ${inspection.hostel.name}`,
      body: `The current SRC inspection expires on ${fmtDateTime(inspection.validUntil!)}. Schedule a renewal inspection before it expires.`,
      link: `/admin/hostels/${inspection.hostelId}`,
    }).catch(() => {});
    await db.hostelInspection.update({ where: { id: inspection.id }, data: { renewalNotifiedAt: now } });
    sent++;
  }
  return NextResponse.json({ ok: true, batches: sent });
}
