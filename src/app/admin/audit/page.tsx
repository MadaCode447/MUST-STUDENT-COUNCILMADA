import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { fmtDateTime } from "@/lib/utils";

export default async function AuditLog() {
  await requirePermission("audit.view");
  const logs = await db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  const actors = await db.user.findMany({ where: { id: { in: [...new Set(logs.map((l) => l.actorId).filter(Boolean) as string[])] } }, select: { id: true, name: true } });
  const name = new Map(actors.map((a) => [a.id, a.name]));
  return (
    <>
      <h1 className="text-2xl font-bold">Audit log</h1>
      <p className="text-sm text-slate-500">Append-only record of sensitive actions. Votes are logged as events only, never with the candidate chosen.</p>
      <div className="card mt-4 overflow-x-auto !p-0"><table className="w-full"><thead><tr><th className="th">When</th><th className="th">Who</th><th className="th">Action</th><th className="th">Target</th><th className="th">IP</th></tr></thead><tbody>
        {logs.map((l) => <tr key={l.id} className="border-t border-slate-100"><td className="td whitespace-nowrap">{fmtDateTime(l.createdAt)}</td><td className="td">{l.actorId ? name.get(l.actorId) ?? l.actorId : "system"}</td><td className="td font-mono text-xs">{l.action}</td><td className="td text-xs">{l.entity} {l.entityId}</td><td className="td text-xs">{l.ip}</td></tr>)}</tbody></table></div>
    </>
  );
}
