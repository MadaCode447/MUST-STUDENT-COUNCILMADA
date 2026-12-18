import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { Empty, Flash } from "@/components/ui";
import { ConfidentialBadge, StatCard, StatusBadge, UrgentBadge } from "@/components/welfare";
import { buildWelfareWhere, type WelfareFilters } from "@/lib/welfare-filters";
import { ALL_CATEGORY_CODES, WELFARE_STATUSES, STATUS_LABEL, categoryLabel, hallOptions, hallRoomLabel, roomOptions, ON_CAMPUS_CATEGORIES, OFF_CAMPUS_CATEGORIES } from "@/lib/welfare";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "Accommodation & welfare | Admin" };

type SP = WelfareFilters & { ok?: string; error?: string };

export default async function AdminWelfare({ searchParams }: { searchParams: Promise<SP> }) {
  const user = await requirePermission("welfare.manage");
  const sp = await searchParams;
  const clear = can(user.role, "welfare.confidential");
  const where = buildWelfareWhere(sp, clear);

  const OPEN = { notIn: ["RESOLVED", "CLOSED"] as ("RESOLVED" | "CLOSED")[] };
  const [items, shown, total, electricity, locks, waterSan, offCampus, unresolved, resolved, requests, hiddenConfidential, hallRows, categoryRows] = await Promise.all([
    db.welfareReport.findMany({ where, orderBy: [{ urgent: "desc" }, { createdAt: "desc" }], take: 100 }),
    db.welfareReport.count({ where }),
    db.welfareReport.count(),
    db.welfareReport.count({ where: { category: "ELECTRICITY" } }),
    db.welfareReport.count({ where: { category: "LOCKS_DOORS" } }),
    db.welfareReport.count({ where: { category: { in: ["WATER", "PLUMBING", "DRAINAGE", "SANITATION"] } } }),
    db.welfareReport.count({ where: { area: "OFF_CAMPUS" } }),
    db.welfareReport.count({ where: { status: OPEN } }),
    db.welfareReport.count({ where: { status: "RESOLVED" } }),
    db.accommodationRequest.count(),
    clear ? Promise.resolve(0) : db.welfareReport.count({ where: { confidential: true } }),
    db.welfareReport.groupBy({ by: ["hall"], where: { area: "ON_CAMPUS", hall: { not: null } }, _count: { _all: true } }),
    db.welfareReport.groupBy({ by: ["category"], _count: { _all: true } }),
  ]);

  const assigneeIds = Array.from(new Set(items.map((i) => i.assignedToId).filter((x): x is string => !!x)));
  const assignees = assigneeIds.length ? await db.user.findMany({ where: { id: { in: assigneeIds } }, select: { id: true, name: true } }) : [];
  const nameOf = new Map(assignees.map((a) => [a.id, a.name]));

  const topHalls = [...hallRows].sort((a, b) => b._count._all - a._count._all).slice(0, 5);
  const topCategories = [...categoryRows].sort((a, b) => b._count._all - a._count._all).slice(0, 5);

  const qs = new URLSearchParams();
  for (const k of ["q", "area", "hall", "room", "category", "status", "from", "to"] as const) if (sp[k]) qs.set(k, sp[k]!);
  const filtered = qs.toString() !== "";
  const allCategories = Array.from(new Map([...ON_CAMPUS_CATEGORIES, ...OFF_CAMPUS_CATEGORIES]).entries());

  return (
    <div>
      <h1 className="text-2xl font-semibold">Accommodation &amp; student welfare</h1>
      <p className="mt-1 text-sm text-slate-600">
        <Link href="/admin/welfare/accommodation" className="font-medium text-must-600 hover:underline">Accommodation requests and waiting list</Link>
      </p>
      <div className="mt-4"><Flash ok={sp.ok} error={sp.error} /></div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        <StatCard label="Total complaints" value={total} />
        <StatCard label="Unresolved" value={unresolved} tone="alert" />
        <StatCard label="Resolved" value={resolved} tone="good" />
        <StatCard label="Off-campus complaints" value={offCampus} href="/admin/welfare?area=OFF_CAMPUS" />
        <StatCard label="Electricity" value={electricity} href="/admin/welfare?category=ELECTRICITY" />
        <StatCard label="Room locks and doors" value={locks} href="/admin/welfare?category=LOCKS_DOORS" />
        <StatCard label="Water and sanitation" value={waterSan} />
        <StatCard label="Requests for on-campus accommodation" value={requests} href="/admin/welfare/accommodation" />
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        <section className="card !p-5">
          <h2 className="text-base font-semibold">Halls with the most reports</h2>
          {topHalls.length === 0 ? <p className="mt-2 text-sm text-slate-500">No on-campus reports yet.</p> : (
            <ol className="mt-3 grid gap-1.5 text-sm">
              {topHalls.map((h) => <li key={h.hall} className="flex justify-between"><Link href={`/admin/welfare?area=ON_CAMPUS&hall=${h.hall}`} className="hover:underline">Hall {h.hall}</Link><strong>{h._count._all}</strong></li>)}
            </ol>
          )}
        </section>
        <section className="card !p-5">
          <h2 className="text-base font-semibold">Most common problems</h2>
          {topCategories.length === 0 ? <p className="mt-2 text-sm text-slate-500">No reports yet.</p> : (
            <ol className="mt-3 grid gap-1.5 text-sm">
              {topCategories.map((c) => <li key={c.category} className="flex justify-between"><Link href={`/admin/welfare?category=${c.category}`} className="hover:underline">{categoryLabel("ON_CAMPUS", c.category)}</Link><strong>{c._count._all}</strong></li>)}
            </ol>
          )}
        </section>
      </div>

      <form method="get" className="card my-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div><label htmlFor="q" className="label">Reference</label><input id="q" name="q" defaultValue={sp.q ?? ""} placeholder="MUST-WEL-2026-0001" className="input" /></div>
        <div><label htmlFor="area" className="label">Where</label>
          <select id="area" name="area" defaultValue={sp.area ?? ""} className="input"><option value="">On and off campus</option><option value="ON_CAMPUS">On campus</option><option value="OFF_CAMPUS">Off campus</option></select></div>
        <div><label htmlFor="hall" className="label">Hall</label>
          <select id="hall" name="hall" defaultValue={sp.hall ?? ""} className="input"><option value="">All halls</option>{hallOptions.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div><label htmlFor="room" className="label">Room</label>
          <select id="room" name="room" defaultValue={sp.room ?? ""} className="input"><option value="">All rooms</option>{roomOptions.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div><label htmlFor="category" className="label">Category</label>
          <select id="category" name="category" defaultValue={sp.category ?? ""} className="input"><option value="">All categories</option>{allCategories.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
        <div><label htmlFor="status" className="label">Status</label>
          <select id="status" name="status" defaultValue={sp.status ?? ""} className="input"><option value="">All statuses</option>{WELFARE_STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></div>
        <div><label htmlFor="from" className="label">Submitted from</label><input id="from" name="from" type="date" defaultValue={sp.from ?? ""} className="input" /></div>
        <div><label htmlFor="to" className="label">Submitted to</label><input id="to" name="to" type="date" defaultValue={sp.to ?? ""} className="input" /></div>
        <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
          <button className="btn">Filter</button>
          {filtered && <Link href="/admin/welfare" className="btn btn-ghost">Clear</Link>}
          <a href={`/admin/welfare/export${filtered ? `?${qs.toString()}` : ""}`} className="btn btn-ghost">Download CSV for management</a>
        </div>
      </form>

      {hiddenConfidential > 0 && <p className="mb-3 text-sm text-slate-500">{hiddenConfidential} confidential report{hiddenConfidential === 1 ? " is" : "s are"} hidden because your role is not cleared for confidential cases.</p>}
      <p className="mb-3 text-sm text-slate-500">{shown} report{shown === 1 ? "" : "s"}{shown > items.length ? `, showing the newest ${items.length}` : ""}</p>

      {items.length === 0 ? <Empty>No reports match these filters.</Empty> : (
        <div className="table-wrap">
          <table className="w-full min-w-[820px]">
            <thead><tr><th className="th">Reference</th><th className="th">Problem</th><th className="th">Where</th><th className="th">Status</th><th className="th">Assigned to</th><th className="th">Submitted</th></tr></thead>
            <tbody>
              {items.map((r) => (
                <tr key={r.id}>
                  <td className="td">
                    <Link href={`/admin/welfare/${r.id}`} className="font-medium text-must-700 hover:underline">{r.reference}</Link>
                    <div className="mt-1 flex gap-1.5">{r.urgent && <UrgentBadge />}{r.confidential && <ConfidentialBadge />}</div>
                  </td>
                  <td className="td">{categoryLabel(r.area, r.category)}</td>
                  <td className="td">{hallRoomLabel(r)}</td>
                  <td className="td"><StatusBadge status={r.status} /></td>
                  <td className="td">{r.assignedToId ? nameOf.get(r.assignedToId) ?? "Officer" : <span className="text-slate-400">Unassigned</span>}</td>
                  <td className="td whitespace-nowrap">{fmtDate(r.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
