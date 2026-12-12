import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { Empty, Flash } from "@/components/ui";
import { StatusBadge } from "@/components/lostfound";
import { moderateItemAction } from "@/actions/lostfound";
import { fmtDate } from "@/lib/utils";

export const metadata = { title: "Lost & Found | Admin" };

type SP = { q?: string; kind?: string; status?: string; mod?: string; ok?: string; error?: string };

export default async function AdminLostFound({ searchParams }: { searchParams: Promise<SP> }) {
  await requirePermission("lostfound.manage");
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 80);
  const kind = sp.kind === "LOST" || sp.kind === "FOUND" ? sp.kind : "";
  const status = ["LOST", "FOUND", "CLAIMED", "RETURNED"].includes(sp.status ?? "") ? (sp.status as "LOST" | "FOUND" | "CLAIMED" | "RETURNED") : "";
  const mod = ["APPROVED", "PENDING", "REJECTED"].includes(sp.mod ?? "") ? (sp.mod as "APPROVED" | "PENDING" | "REJECTED") : "";

  const where: Prisma.LostFoundItemWhereInput = {
    ...(kind ? { kind } : {}), ...(status ? { status } : {}), ...(mod ? { moderation: mod } : {}),
    ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" } }, { reporterName: { contains: q, mode: "insensitive" } }, { location: { contains: q, mode: "insensitive" } }] } : {}),
  };

  const [items, total, hidden, pendingClaims] = await Promise.all([
    db.lostFoundItem.findMany({
      where, orderBy: { createdAt: "desc" }, take: 100,
      include: { claims: { where: { status: "PENDING" }, select: { id: true } } },
    }),
    db.lostFoundItem.count(),
    db.lostFoundItem.count({ where: { moderation: { not: "APPROVED" } } }),
    db.lostFoundClaim.count({ where: { status: "PENDING" } }),
  ]);

  return (
    <div>
      <h1 className="text-2xl font-semibold">Lost &amp; Found</h1>
      <p className="mt-1 text-sm text-slate-600">{total} reports, {hidden} hidden, {pendingClaims} requests waiting for review.</p>
      <div className="mt-4"><Flash ok={sp.ok} error={sp.error} /></div>

      <form method="get" className="card mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr_auto] lg:items-end">
        <div>
          <label htmlFor="q" className="label">Search</label>
          <input id="q" name="q" defaultValue={q} placeholder="Item, reporter or location" className="input" />
        </div>
        <div>
          <label htmlFor="kind" className="label">Type</label>
          <select id="kind" name="kind" defaultValue={kind} className="input">
            <option value="">All</option><option value="LOST">Lost</option><option value="FOUND">Found</option>
          </select>
        </div>
        <div>
          <label htmlFor="status" className="label">Status</label>
          <select id="status" name="status" defaultValue={status} className="input">
            <option value="">All</option><option value="LOST">Lost</option><option value="FOUND">Found</option>
            <option value="CLAIMED">Claimed</option><option value="RETURNED">Returned</option>
          </select>
        </div>
        <div>
          <label htmlFor="mod" className="label">Visibility</label>
          <select id="mod" name="mod" defaultValue={mod} className="input">
            <option value="">All</option><option value="APPROVED">Visible</option>
            <option value="PENDING">Pending</option><option value="REJECTED">Hidden</option>
          </select>
        </div>
        <div className="flex gap-2">
          <button className="btn">Filter</button>
          {(q || kind || status || mod) && <Link href="/admin/lost-and-found" className="btn btn-ghost">Clear</Link>}
        </div>
      </form>

      {items.length === 0 ? <Empty>No reports match these filters.</Empty> : (
        <div className="table-wrap">
          <table className="w-full min-w-[760px]">
            <thead>
              <tr><th className="th">Item</th><th className="th">Status</th><th className="th">Visibility</th><th className="th">Reporter</th><th className="th">Reported</th><th className="th">Actions</th></tr>
            </thead>
            <tbody>
              {items.map((i) => (
                <tr key={i.id}>
                  <td className="td">
                    <Link href={`/admin/lost-and-found/${i.id}`} className="font-medium text-must-700 hover:underline">{i.title}</Link>
                    <p className="text-xs text-slate-500">{i.kind === "LOST" ? "Lost" : "Found"}, {i.category}, {i.location}</p>
                    {i.claims.length > 0 && <span className="badge badge-accent mt-1">{i.claims.length} to review</span>}
                  </td>
                  <td className="td"><StatusBadge status={i.status} compact /></td>
                  <td className="td"><span className="badge">{i.moderation === "APPROVED" ? "Visible" : i.moderation === "PENDING" ? "Pending" : "Hidden"}</span></td>
                  <td className="td"><p>{i.reporterName}</p><p className="break-all text-xs text-slate-500">{i.contact}</p></td>
                  <td className="td whitespace-nowrap">{fmtDate(i.createdAt)}</td>
                  <td className="td">
                    <div className="flex flex-wrap gap-2">
                      <Link href={`/admin/lost-and-found/${i.id}`} className="btn btn-ghost btn-sm">Manage</Link>
                      <form action={moderateItemAction}>
                        <input type="hidden" name="id" value={i.id} />
                        <input type="hidden" name="back" value="/admin/lost-and-found" />
                        {i.moderation === "APPROVED"
                          ? <button name="decision" value="REJECT" className="btn btn-ghost btn-sm">Hide</button>
                          : <button name="decision" value="APPROVE" className="btn btn-sm">Approve</button>}
                      </form>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
