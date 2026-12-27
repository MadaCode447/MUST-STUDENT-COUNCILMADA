import { db } from "@/lib/db";
import { requirePermission } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/permissions";
import { setUserRoleAction, toggleUserActiveAction, verifyStudentAction } from "@/actions/admin";
import { Flash } from "@/components/ui";

function StatusBadge({ kind, label }: { kind: "success" | "warning" | "danger"; label: string }) {
  const styles = {
    success: "border-emerald-200 bg-emerald-50 text-emerald-700",
    warning: "border-amber-200 bg-amber-50 text-amber-800",
    danger: "border-rose-200 bg-rose-50 text-rose-700",
  };
  const icon = kind === "success" ? "fa-circle-check" : kind === "warning" ? "fa-circle-exclamation" : "fa-circle-xmark";
  return (
    <span className={`inline-flex w-fit items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1 text-[11px] font-semibold leading-none ${styles[kind]}`}>
      <i className={`fa-solid ${icon} text-[11px]`} aria-hidden="true" />
      {label}
    </span>
  );
}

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
        <table className="w-full min-w-[760px]">
          <thead><tr><th className="th">Student</th><th className="th">Status</th><th className="th">Role</th><th className="th">Actions</th></tr></thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id} className="border-t border-slate-100">
                <td className="td"><b>{u.name}</b><br /><span className="text-xs text-slate-500">{u.email}<br />{u.regNumber} {u.faculty && `· ${u.faculty}`}</span></td>
                <td className="td">
                  <div className="flex min-w-[150px] flex-col items-start gap-1.5">
                    <StatusBadge kind={u.emailVerifiedAt ? "success" : "warning"} label={u.emailVerifiedAt ? "Email verified" : "Email not verified"} />
                    <StatusBadge kind={u.studentVerified ? "success" : "warning"} label={u.studentVerified ? "Student verified" : "Student not verified"} />
                    <StatusBadge kind={u.isActive ? "success" : "danger"} label={u.isActive ? "Account active" : "Account inactive"} />
                  </div>
                </td>
                <td className="td">
                  <form action={setUserRoleAction} className="flex gap-1"><input type="hidden" name="id" value={u.id} />
                    <select name="role" defaultValue={u.role} className="input !py-1 text-xs" disabled={u.id === me.id}>{Object.entries(ROLE_LABELS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                    <button className="btn btn-sm" disabled={u.id === me.id}>Set</button>
                  </form>
                </td>
                <td className="td space-y-1">
                  {!u.studentVerified && <form action={verifyStudentAction}><input type="hidden" name="id" value={u.id} /><button className="btn btn-ghost btn-sm">Verify student</button></form>}
                  {u.id !== me.id && <form action={toggleUserActiveAction}><input type="hidden" name="id" value={u.id} /><button className="btn btn-ghost btn-sm">{u.isActive ? "Deactivate" : "Reactivate"}</button></form>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
