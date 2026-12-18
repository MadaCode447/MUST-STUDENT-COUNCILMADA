import Link from "next/link";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { Empty, Field, Flash } from "@/components/ui";
import { SubmitButton } from "@/components/SubmitButton";
import { AccStatusBadge, StatCard, UrgentBadge } from "@/components/welfare";
import { recordVacancyAction } from "@/actions/welfare-admin";
import { ACC_STATUSES, ACC_STATUS_LABEL, HOUSING_DISCLAIMER, REQUEST_TYPE_LABEL, hallOptions } from "@/lib/welfare";
import { fmtDate, fmtDateTime } from "@/lib/utils";

export const metadata = { title: "Accommodation requests | Admin" };

export default async function AdminAccommodation({ searchParams }: { searchParams: Promise<{ status?: string; ok?: string; error?: string }> }) {
  await requirePermission("welfare.manage");
  const sp = await searchParams;
  const status = (ACC_STATUSES as readonly string[]).includes(sp.status ?? "") ? (sp.status as (typeof ACC_STATUSES)[number]) : undefined;

  const [items, counts, vacancies] = await Promise.all([
    db.accommodationRequest.findMany({
      where: status ? { status } : {},
      orderBy: [{ urgent: "desc" }, { createdAt: "asc" }], // oldest first: fair order for a waiting list
      take: 200,
    }),
    db.accommodationRequest.groupBy({ by: ["status"], _count: { _all: true } }),
    db.accommodationVacancy.findMany({ orderBy: { createdAt: "desc" }, take: 8 }),
  ]);
  const countOf = (s: string) => counts.find((c) => c.status === s)?._count._all ?? 0;
  const people = await db.user.findMany({
    where: { id: { in: Array.from(new Set([...items.map((i) => i.studentId), ...vacancies.map((v) => v.recordedById)])) } },
    select: { id: true, name: true, regNumber: true },
  });
  const byId = new Map(people.map((p) => [p.id, p]));

  return (
    <div>
      <Link href="/admin/welfare" className="text-sm font-medium text-must-600 hover:underline">Back to welfare dashboard</Link>
      <h1 className="mt-3 text-2xl font-semibold">On-campus accommodation requests</h1>
      <p className="mt-1 max-w-3xl text-sm leading-relaxed text-slate-600">{HOUSING_DISCLAIMER}</p>
      <div className="mt-4"><Flash ok={sp.ok} error={sp.error} /></div>

      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {ACC_STATUSES.map((s) => <StatCard key={s} label={ACC_STATUS_LABEL[s]} value={countOf(s)} href={`/admin/welfare/accommodation?status=${s}`} />)}
      </div>

      <div className="my-6 flex flex-wrap gap-2">
        <Link href="/admin/welfare/accommodation" className={`btn btn-sm ${status ? "btn-ghost" : ""}`}>All</Link>
        {ACC_STATUSES.map((s) => <Link key={s} href={`/admin/welfare/accommodation?status=${s}`} className={`btn btn-sm ${status === s ? "" : "btn-ghost"}`}>{ACC_STATUS_LABEL[s]}</Link>)}
      </div>

      {items.length === 0 ? <Empty>No requests match.</Empty> : (
        <div className="table-wrap">
          <table className="w-full min-w-[820px]">
            <thead><tr><th className="th">Reference</th><th className="th">Student</th><th className="th">Request</th><th className="th">Status</th><th className="th">Position</th><th className="th">Sent</th></tr></thead>
            <tbody>
              {items.map((r) => {
                const st = byId.get(r.studentId);
                return (
                  <tr key={r.id}>
                    <td className="td"><Link href={`/admin/welfare/accommodation/${r.id}`} className="font-medium text-must-700 hover:underline">{r.reference}</Link>{r.urgent && <div className="mt-1"><UrgentBadge /></div>}</td>
                    <td className="td">{st?.name ?? "Unknown"}<p className="text-xs text-slate-500">{st?.regNumber ?? ""}, {r.programme}, year {r.yearOfStudy}</p></td>
                    <td className="td text-sm">{REQUEST_TYPE_LABEL[r.requestType]}</td>
                    <td className="td"><AccStatusBadge status={r.status} /></td>
                    <td className="td">{r.waitlistPosition ?? ""}</td>
                    <td className="td whitespace-nowrap">{fmtDate(r.createdAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <section className="mt-10 grid gap-6 lg:grid-cols-2">
        <form action={recordVacancyAction} className="card grid gap-3 !p-5">
          <h2 className="text-lg font-semibold">Record a vacancy</h2>
          <p className="text-xs leading-relaxed text-slate-500">This only records that a place became available. It does not allocate a room. The housing office decides who is accommodated.</p>
          <div>
            <label htmlFor="hall" className="label">Hall (optional)</label>
            <select id="hall" name="hall" className="input"><option value="">Not specified</option>{hallOptions.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
          </div>
          <Field label="Number of places" name="rooms" defaultValue="1" />
          <Field label="Note (optional)" name="note" />
          <label className="flex items-center gap-2.5 text-sm text-slate-700"><input type="checkbox" name="notifyWaitlisted" className="h-4 w-4" /> Tell waitlisted students a vacancy was recorded</label>
          <div><SubmitButton pendingText="Saving…">Record vacancy</SubmitButton></div>
        </form>
        <section className="card !p-5">
          <h2 className="text-lg font-semibold">Recent vacancies</h2>
          {vacancies.length === 0 ? <p className="mt-2 text-sm text-slate-500">None recorded yet.</p> : (
            <ul className="mt-3 grid gap-3 text-sm">
              {vacancies.map((v) => (
                <li key={v.id}>
                  <strong>{v.rooms} place{v.rooms === 1 ? "" : "s"}{v.hall ? `, Hall ${v.hall}` : ""}</strong>
                  <p className="text-xs text-slate-500">{fmtDateTime(v.createdAt)}, recorded by {byId.get(v.recordedById)?.name ?? "an officer"}</p>
                  {v.note && <p className="text-slate-600">{v.note}</p>}
                </li>
              ))}
            </ul>
          )}
        </section>
      </section>
    </div>
  );
}
