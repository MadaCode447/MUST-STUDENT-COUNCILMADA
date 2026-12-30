import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser, canVote } from "@/lib/auth";
import { markNotificationsReadAction, requestStudentEmailVerificationAction } from "@/actions/auth";
import { Container, Empty, Flash } from "@/components/ui";
import { fmtDateTime } from "@/lib/utils";
import { studentEmailFromRegNumber } from "@/lib/student-email";

export const metadata = { title: "My Dashboard" };

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const q = await searchParams;
  const user = await requireUser();
  const now = new Date();
  const [rsvps, notes, news, elections] = await Promise.all([
    db.eventRsvp.findMany({ where: { userId: user.id, status: { not: "CANCELLED" } }, include: { event: true }, orderBy: { event: { startsAt: "desc" } }, take: 20 }),
    db.notification.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 10 }),
    db.announcement.findMany({ where: { publishedAt: { not: null } }, orderBy: { publishedAt: "desc" }, take: 4 }),
    db.election.findMany({ where: { isPublished: true, closesAt: { gte: now } }, orderBy: { opensAt: "asc" } }),
  ]);
  const unread = notes.filter((n) => !n.readAt).length;
  const officialEmail = user.regNumber ? studentEmailFromRegNumber(user.regNumber) : "";
  const officialEmailVerified = !!user.emailVerifiedAt && user.email === officialEmail;

  return (
    <Container>
      <Flash {...q} />
      <h1 className="text-3xl font-bold">Dashboard</h1>
      <p className="mt-1 text-sm text-slate-600">Welcome back, {user.name.split(" ")[0]}.</p>

      <div className="card mt-4 text-sm">
        <h2 className="font-semibold">Account status</h2>
        <ul className="mt-2 space-y-1">
          <li>{officialEmailVerified ? "✅ MUST email verified" : "⚠️ MUST email not verified yet."}</li>
          <li>{user.studentVerified ? "✅ Student identity verified" : "⚠️ Registration number not found on the official list. Contact the Electoral Commission to be verified."}</li>
          <li>{canVote(user) ? "🗳️ Eligible to vote" : "🚫 Not yet eligible to vote"}</li>
        </ul>
        {!officialEmailVerified && <form action={requestStudentEmailVerificationAction} className="mt-3">
          <button className="btn btn-sm">Send verification link</button>
          <p className="mt-1 text-xs text-slate-500">We will email a secure verification link to {officialEmail}. You do not need an administrator to send it.</p>
        </form>}
        <Link href="/dashboard/profile" className="mt-2 inline-block text-must-600 underline">Edit profile & settings</Link>
      </div>

      <section className="mt-6 card border-l-4 border-must-600 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-lg font-bold">Student Community</h2><p className="mt-1 text-sm text-slate-600">Find fellow MUST students, send message requests and chat privately after they accept.</p></div>
          <div className="flex flex-wrap gap-2"><Link href="/students" className="btn">Student directory</Link><Link href="/messages" className="btn btn-ghost">My messages</Link><Link href="/messages/requests" className="btn btn-ghost">Requests</Link></div>
        </div>
      </section>

      <section className="mt-6 card border-l-4 border-must-600 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-lg font-bold">Hostel Assessment &amp; Guide</h2><p className="mt-1 text-sm text-slate-600">Find and compare accommodation around MUST, view assessment information and submit feedback.</p></div>
          <Link href="/hostels" className="btn">Browse hostels</Link>
        </div>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section>
          <div className="flex items-center justify-between"><h2 className="text-xl font-bold">Notifications {unread > 0 && <span className="badge">{unread} new</span>}</h2>
            {unread > 0 && <form action={markNotificationsReadAction}><button className="text-sm text-must-600 underline">Mark all read</button></form>}</div>
          <div className="mt-3 space-y-2">
            {notes.length === 0 && <Empty>No notifications.</Empty>}
            {notes.map((n) => (
              <div key={n.id} className={`card !p-3 text-sm ${n.readAt ? "" : "border-must-500"}`}>
                <p className="font-medium">{n.link ? <Link href={n.link} className="hover:underline">{n.title}</Link> : n.title}</p>
                <p className="text-slate-600">{n.body}</p><p className="text-xs text-slate-400">{fmtDateTime(n.createdAt)}</p>
              </div>
            ))}
          </div>
        </section>

        <section>
          <h2 className="text-xl font-bold">Elections</h2>
          <div className="mt-3 space-y-2">
            {elections.length === 0 && <Empty>No current or upcoming elections.</Empty>}
            {elections.map((e) => <Link key={e.id} href={`/elections/${e.id}`} className="card block !p-3 text-sm hover:shadow-md"><b>{e.title}</b><br />Closes {fmtDateTime(e.closesAt)}</Link>)}
          </div>
          <h2 className="mt-6 text-xl font-bold">Latest announcements</h2>
          <div className="mt-3 space-y-2">{news.map((n) => <Link key={n.id} href={`/news/${n.slug}`} className="card block !p-3 text-sm hover:shadow-md">{n.title}</Link>)}</div>
        </section>
      </div>

      <section className="mt-8 card"><h2 className="text-xl font-bold">Academic Affairs</h2><p className="mt-2 text-sm text-slate-600">Report missing grades, SUPs, carry-over modules and other academic concerns, then track your case.</p><div className="mt-3 flex flex-wrap gap-2"><Link href="/academic-affairs" className="btn">Submit academic report</Link><Link href="/my-academic-reports" className="btn btn-ghost">My Academic Reports</Link></div></section>

      <section className="mt-8">
        <h2 className="text-xl font-bold">My event registrations</h2>
        <div className="mt-3 space-y-2">
          {rsvps.length === 0 && <Empty>You haven't registered for any events. <Link href="/events" className="text-must-600 underline">Browse events</Link>.</Empty>}
          {rsvps.map((r) => (
            <Link key={r.id} href={`/events/${r.eventId}`} className="card flex flex-wrap items-center justify-between gap-2 !p-3 text-sm hover:shadow-md">
              <span><b>{r.event.title}</b><br />{fmtDateTime(r.event.startsAt)} · {r.event.venue}</span>
              <span className="text-right"><span className="badge">{r.status.toLowerCase()}</span>{r.attended && <span className="badge ml-1 !bg-green-100 !text-green-800">attended</span>}<br /><span className="font-mono text-xs">{r.confirmationCode}</span></span>
            </Link>
          ))}
        </div>
      </section>
    </Container>
  );
}
