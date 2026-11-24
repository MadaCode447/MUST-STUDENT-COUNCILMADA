import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/permissions";
import { setUserRoleAction, toggleUserActiveAction, verifyStudentAction } from "@/actions/admin";
import { Flash } from "@/components/ui";

export default async function Users({ searchParams }: { searchParams: Promise<{ ok?: string; error?: string; q?: string }> }) {
  const q = await searchParams;
  const me = await requirePermission("users.manage");
  const term = q.q?.trim();
  const users = await db.user.findMany({
    where: term ? { OR: [{ email: { contains: term, mode: "insensitive" } }, { name: { contains: term, mode: "insensitive" } }, { regNumber: { contains: term, mode: "insensitive" } }] } : {},
    orderBy: { createdAt: "desc" }, take: 100,
  });
  return (
    <>
      <h1 className="text-2xl font-bold">Students & roles</h1>
      <Flash {...q} />
      <form className="my-4 flex gap-2"><input name="q" defaultValue={term} placeholder="Search name, email, reg number" className="input max-w-sm" /><button className="btn">Search</button></form>
      <div className="card overflow-x-auto !p-0">
        <table className="w-full"><thead><tr><th className="th">Student</th><th className="th">Status</th><th className="th">Role</th><th className="th">Actions</th></tr></thead><tbody>
          {users.map((u) => (
            <tr key={u.id} className="border-t border-slate-100">
              <td className="td"><b>{u.name}</b><br /><span className="text-xs text-slate-500">{u.email}<br />{u.regNumber} {u.faculty && `· ${u.faculty}`}</span></td>
              <td className="td text-xs">{u.emailVerifiedAt ? "✅ email" : "⚠️ email"}<br />{u.studentVerified ? "✅ student" : "⚠️ student"}<br />{u.isActive ? "Active" : "Deactivated"}</td>
              <td className="td">
                <form action={setUserRoleAction} className="flex gap-1"><input type="hidden" name="id" value={u.id} />
                  <select name="role" defaultValue={u.role} className="input !py-1 text-xs" disabled={u.id === me.id}>{Object.entries(ROLE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                  <button className="btn btn-sm" disabled={u.id === me.id}>Set</button></form>
              </td>
              <td className="td space-y-1">
                {!u.studentVerified && <form action={verifyStudentAction}><input type="hidden" name="id" value={u.id} /><button className="btn btn-ghost btn-sm">Verify student</button></form>}
                {u.id !== me.id && <form action={toggleUserActiveAction}><input type="hidden" name="id" value={u.id} /><button className="btn btn-ghost btn-sm">{u.isActive ? "Deactivate" : "Reactivate"}</button></form>}
              </td>
            </tr>))}
        </tbody></table>
      </div>
    </>
  );
}
