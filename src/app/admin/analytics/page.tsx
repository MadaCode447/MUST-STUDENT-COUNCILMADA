import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";

export default async function Analytics() {
  await requirePermission("analytics.view");
  const since = new Date(Date.now() - 30 * 86400_000);
  const [views, topPages, students, rsvps, feedback, daily] = await Promise.all([
    db.pageView.count({ where: { createdAt: { gte: since } } }),
    db.pageView.groupBy({ by: ["path"], where: { createdAt: { gte: since } }, _count: { _all: true }, orderBy: { _count: { path: "desc" } }, take: 10 }),
    db.user.count({ where: { role: "STUDENT" } }),
    db.eventRsvp.count({ where: { status: "CONFIRMED" } }),
    db.feedback.count(),
    db.$queryRaw<{ d: Date; n: bigint }[]>`SELECT date_trunc('day', "createdAt") AS d, count(*)::bigint AS n FROM "PageView" WHERE "createdAt" >= ${since} GROUP BY 1 ORDER BY 1`,
  ]);
  const max = Math.max(1, ...daily.map((r) => Number(r.n)));
  return (
    <>
      <h1 className="text-2xl font-bold">Analytics (last 30 days)</h1>
      <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[["Page views", views], ["Registered students", students], ["Event registrations", rsvps], ["Feedback submissions", feedback]].map(([l, v]) => <div key={String(l)} className="card"><p className="text-sm text-slate-500">{l}</p><p className="text-2xl font-bold text-must-700">{v}</p></div>)}
      </div>
      <section className="card mt-6"><h2 className="font-semibold">Daily views</h2>
        <div className="mt-3 flex h-32 items-end gap-1" role="img" aria-label="Daily page views bar chart">{daily.map((r) => <div key={String(r.d)} title={`${new Date(r.d).toDateString()}: ${r.n}`} className="flex-1 rounded-t bg-must-500" style={{ height: `${(Number(r.n) / max) * 100}%` }} />)}</div></section>
      <section className="card mt-4"><h2 className="font-semibold">Top pages</h2><ol className="mt-2 text-sm">{topPages.map((p) => <li key={p.path} className="flex justify-between border-t border-slate-100 py-1"><span>{p.path}</span><span>{p._count._all}</span></li>)}</ol></section>
      <p className="mt-4 text-xs text-slate-400">Privacy-friendly: only the page path and date are stored. No IP addresses, cookies or user IDs.</p>
    </>
  );
}
