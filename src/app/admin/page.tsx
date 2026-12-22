import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { Flash } from "@/components/ui";
import { mwk } from "@/lib/utils";

export default async function AdminHome({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string }> }) {
  const q = await searchParams;
  const u = await requireStaff();
  const now = new Date();
  const [students, events, openFeedback, donated] = await Promise.all([
    can(u.role, "users.manage") ? db.user.count({ where: { role: "STUDENT" } }) : null,
    can(u.role, "events.manage") ? db.event.count({ where: { status: "PUBLISHED", endsAt: { gte: now } } }) : null,
    can(u.role, "feedback.review") ? db.feedback.count({ where: { status: { in: ["RECEIVED", "UNDER_REVIEW"] }, ...(can(u.role, "feedback.confidential") ? {} : { confidential: false }) } }) : null,
    can(u.role, "donations.view") ? db.donation.aggregate({ where: { status: "CONFIRMED" }, _sum: { amount: true } }) : null,
  ]);
  const hostelCount = can(u.role, "hostel.manage", u.permissions) || can(u.role, "hostel.register", u.permissions) || can(u.role, "hostel.review", u.permissions) ? await db.hostel.count({ where: { status: "PENDING_VERIFICATION" } }) : null;
  const tiles: [string, string | number | null][] = [
    ...(hostelCount !== null ? [["Hostel registrations awaiting review", hostelCount] as [string, string | number]] : []),
    ["Registered students", students], ["Upcoming events", events], ["Open complaints", openFeedback],
    ["Confirmed donations", donated ? mwk(Number(donated._sum.amount ?? 0)) : null],
  ];
  return (
    <>
      <h1 className="text-2xl font-bold">Welcome, {u.name}</h1>
      <Flash {...q} />
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.filter(([, v]) => v !== null).map(([l, v]) => <div key={l} className="card"><p className="text-sm text-slate-500">{l}</p><p className="text-2xl font-bold text-must-700">{v}</p></div>)}
      </div>
      {(u.role === "SUPER_ADMIN" || can(u.role, "hostel.view", u.permissions) || can(u.role, "hostel.manage", u.permissions) || can(u.role, "hostel.register", u.permissions) || can(u.role, "hostel.inspect", u.permissions) || can(u.role, "hostel.review", u.permissions) || can(u.role, "hostel.publish", u.permissions) || can(u.role, "hostel.survey.analytics", u.permissions) || can(u.role, "hostel.recommend", u.permissions) || can(u.role, "hostel.suspend", u.permissions)) && <div className="mt-6"><a href="/admin/hostels" className="inline-flex rounded-lg bg-must-600 px-4 py-2.5 font-semibold text-white">Open Hostel Assessment dashboard</a></div>}
      <p className="mt-6 text-sm text-slate-500">Use the menu to manage the parts of the platform your role allows.</p>
    </>
  );
}
